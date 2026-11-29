using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

namespace HudSensor
{
    internal static class GameForeground
    {
        [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
        [DllImport("user32.dll")] private static extern bool IsWindow(IntPtr window);
        [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr window);
        private delegate bool WindowCallback(IntPtr window, IntPtr state);
        [DllImport("user32.dll")] private static extern bool EnumWindows(WindowCallback callback, IntPtr state);
        [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
        [DllImport("dwmapi.dll")] private static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr window, StringBuilder name, int max);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern IntPtr OpenProcess(uint access, bool inherit, uint processId);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder name, ref int size);
        [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);

        private static readonly object Gate = new object();
        private static bool _enabled;
        private static int _owner;
        private static WindowInfo _current;
        private static WindowInfo _external;
        private static readonly Dictionary<IntPtr, WindowInfo> Windows = new Dictionary<IntPtr, WindowInfo>();
        private static readonly Dictionary<IntPtr, WindowInfo> Tracked = new Dictionary<IntPtr, WindowInfo>();
        private static readonly Dictionary<IntPtr, List<WindowInfo>> Fronts = new Dictionary<IntPtr, List<WindowInfo>>();
        private static readonly HashSet<string> Paths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private static readonly HashSet<string> Names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private static readonly HashSet<string> FallbackNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        internal static void Configure(bool enabled, int owner, string encoded)
        {
            lock (Gate)
            {
                if (_enabled != enabled || _owner != owner) { _current = null; _external = null; Windows.Clear(); Tracked.Clear(); Fronts.Clear(); }
                _enabled = enabled;
                _owner = owner;
                Paths.Clear(); Names.Clear(); FallbackNames.Clear();
                var files = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                try
                {
                    foreach (var executable in Encoding.UTF8.GetString(Convert.FromBase64String(encoded)).Split('\0'))
                    {
                        if (!executable.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) continue;
                        var file = Path.GetFileName(executable);
                        files[file] = files.TryGetValue(file, out var count) ? count + 1 : 1;
                        if (Path.IsPathRooted(executable)) Paths.Add(Path.GetFullPath(executable));
                        else Names.Add(file);
                    }
                }
                catch { }
                foreach (var file in files) if (file.Value == 1) FallbackNames.Add(file.Key);
            }
        }

        private static WindowInfo Read(IntPtr window, uint pid, bool own)
        {
            if (!Windows.TryGetValue(window, out var info) || info.Pid != pid) Windows[window] = info = new WindowInfo(window, pid, own);
            return info;
        }

        internal static void Write(JsonWriter json)
        {
            lock (Gate)
            {
                if (!_enabled) return;
                var window = GetForegroundWindow();
                GetWindowThreadProcessId(window, out var pid);
                var own = pid != 0 && pid == _owner;
                _current = Read(window, pid, own);
                if (!own) _external = _current;
                if (!own && _current.Matches()) Tracked[window] = _current;
                if (!own && _current.CanLead)
                {
                    var monitor = _current.Monitor;
                    if (!Fronts.TryGetValue(monitor, out var history)) Fronts[monitor] = history = new List<WindowInfo>();
                    history.RemoveAll(item => item.Window == window);
                    history.Insert(0, _current);
                    if (history.Count > 32) history.RemoveAt(history.Count - 1);
                }
                foreach (var front in Fronts.ToArray())
                {
                    front.Value.RemoveAll(item => !item.CanLead || item.Monitor != front.Key);
                    if (front.Value.Count == 0) Fronts.Remove(front.Key);
                }
                var seen = new HashSet<IntPtr>();
                var enumerated = EnumWindows((item, state) =>
                {
                    if (!IsWindowVisible(item)) return true;
                    GetWindowThreadProcessId(item, out var id);
                    if (id == 0 || id == _owner) return true;
                    seen.Add(item);
                    var info = Read(item, id, false);
                    if (info.Matches()) Tracked[item] = info;
                    return true;
                }, IntPtr.Zero);
                foreach (var stale in Tracked.Where(item => !item.Value.Valid || !item.Value.Matches()).Select(item => item.Key).ToArray()) Tracked.Remove(stale);
                if (enumerated)
                {
                    foreach (var stale in Windows.Keys.Where(item => !seen.Contains(item) && !Tracked.ContainsKey(item)).ToArray()) Windows.Remove(stale);
                }
                json.BeginObject("foreground").Prop("own", own);
                _current.Write(json);
                json.BeginArray("fronts");
                foreach (var front in Fronts.Values)
                {
                    json.BeginObject();
                    front[0].Write(json);
                    json.EndObject();
                }
                json.EndArray();
                if (own && _external != null)
                {
                    json.BeginObject("previous");
                    _external.Write(json);
                    json.EndObject();
                }
                if (enumerated || Tracked.Count > 0)
                {
                    json.BeginArray("games");
                    foreach (var game in Tracked.Values)
                    {
                        json.BeginObject();
                        game.Write(json);
                        json.EndObject();
                    }
                    json.EndArray();
                }
                json.EndObject();
            }
        }

        private sealed class WindowInfo
        {
            internal readonly IntPtr Window;
            internal readonly uint Pid;
            private readonly string _path;
            private readonly string _executable;
            private readonly bool _shell;

            internal WindowInfo(IntPtr window, uint pid, bool own)
            {
                Window = window;
                Pid = pid;
                var className = new StringBuilder(64);
                GetClassName(window, className, className.Capacity);
                var name = className.ToString();
                _shell = name == "Progman" || name == "WorkerW" || name == "Shell_TrayWnd" || name == "Shell_SecondaryTrayWnd";
                if (own || pid == 0 || _shell) return;
                var process = OpenProcess(0x1000, false, pid);
                if (process != IntPtr.Zero)
                {
                    try
                    {
                        var file = new StringBuilder(32768);
                        var size = file.Capacity;
                        if (QueryFullProcessImageName(process, 0, file, ref size)) _path = file.ToString();
                    }
                    finally { CloseHandle(process); }
                }
                if (!string.IsNullOrEmpty(_path)) _executable = Path.GetFileName(_path);
                else
                {
                    try { using (var item = Process.GetProcessById((int)pid)) _executable = item.ProcessName + ".exe"; }
                    catch { }
                }
            }

            internal void Write(JsonWriter json)
            {
                var valid = Valid;
                var monitor = valid ? MonitorFromWindow(Window, 0) : IntPtr.Zero;
                var visible = valid && IsWindowVisible(Window) && monitor != IntPtr.Zero;
                if (visible && DwmGetWindowAttribute(Window, 14, out var cloaked, 4) == 0 && cloaked != 0) visible = false;
                json.Prop("pid", Pid, 0).Prop("path", _path).Prop("executable", _executable).Prop("monitor", monitor == IntPtr.Zero ? null : monitor.ToInt64().ToString())
                    .Prop("visible", visible).Prop("minimized", valid && IsIconic(Window)).Prop("shell", _shell);
            }

            internal bool Valid
            {
                get
                {
                    GetWindowThreadProcessId(Window, out var currentPid);
                    return IsWindow(Window) && currentPid == Pid;
                }
            }

            internal IntPtr Monitor { get { return Valid ? MonitorFromWindow(Window, 0) : IntPtr.Zero; } }

            internal bool CanLead
            {
                get
                {
                    if (_shell || !Valid || !IsWindowVisible(Window) || IsIconic(Window) || Monitor == IntPtr.Zero) return false;
                    return DwmGetWindowAttribute(Window, 14, out var cloaked, 4) != 0 || cloaked == 0;
                }
            }

            internal bool Matches()
            {
                return !_shell && (!string.IsNullOrEmpty(_path) && Paths.Contains(_path) || !string.IsNullOrEmpty(_executable) && (Names.Contains(_executable) || string.IsNullOrEmpty(_path) && FallbackNames.Contains(_executable)));
            }
        }
    }
}
