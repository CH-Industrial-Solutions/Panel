# Abre el Panel CH en Edge (modo app) y le pone el icono JARVIS a la ventana y a la barra de tareas.
# Si el panel ya esta abierto, solo lo trae al frente.
$raiz  = Split-Path -Parent $MyInvocation.MyCommand.Path
$icono = Join-Path $raiz 'assets\icono-jarvis.ico'
$uri   = ([System.Uri](Join-Path $raiz 'index.html')).AbsoluteUri
$titulo = 'CH Industrial Solutions'
$appId  = 'CHIndustrial.PanelJarvis'

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class Ventana {
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore ps);

  [StructLayout(LayoutKind.Sequential, Pack=4)] public struct PROPERTYKEY { public Guid fmtid; public uint pid; }
  [StructLayout(LayoutKind.Sequential)] public struct PROPVARIANT { public ushort vt; ushort r1, r2, r3; public IntPtr p; IntPtr p2; }
  [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IPropertyStore {
    int GetCount(out uint c); int GetAt(uint i, out PROPERTYKEY k); int GetValue(ref PROPERTYKEY k, out PROPVARIANT v);
    int SetValue(ref PROPERTYKEY k, ref PROPVARIANT v); int Commit();
  }

  public static List<IntPtr> Buscar(string titulo) {
    var r = new List<IntPtr>();
    EnumWindows((h, p) => {
      if (!IsWindowVisible(h)) return true;
      var s = new StringBuilder(512); GetWindowText(h, s, 512);
      var c = new StringBuilder(256); GetClassName(h, c, 256);
      if (s.ToString().StartsWith(titulo) && c.ToString().StartsWith("Chrome_WidgetWin")) r.Add(h);
      return true;
    }, IntPtr.Zero);
    return r;
  }

  static void Poner(IPropertyStore ps, uint pid, string valor) {
    var k = new PROPERTYKEY { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = pid };
    var v = new PROPVARIANT { vt = 31, p = Marshal.StringToCoTaskMemUni(valor) };
    ps.SetValue(ref k, ref v);
    Marshal.FreeCoTaskMem(v.p);
  }

  public static void Marcar(IntPtr h, string appId, string icono, string relanzar, string nombre) {
    var iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
    IPropertyStore ps;
    if (SHGetPropertyStoreForWindow(h, ref iid, out ps) == 0) {
      Poner(ps, 2, relanzar);           // RelaunchCommand
      Poner(ps, 4, nombre);             // RelaunchDisplayNameResource
      Poner(ps, 3, icono + ",0");       // RelaunchIconResource
      Poner(ps, 5, appId);              // AppUserModel.ID (grupo propio en la barra)
      ps.Commit();
      Marshal.ReleaseComObject(ps);
    }
    var grande = new System.Drawing.Icon(icono, 256, 256);
    var chico  = new System.Drawing.Icon(icono, 32, 32);
    SendMessage(h, 0x80, (IntPtr)1, grande.Handle); // WM_SETICON big
    SendMessage(h, 0x80, (IntPtr)0, chico.Handle);  // WM_SETICON small
  }
}
"@

$ya = [Ventana]::Buscar($titulo)
if ($ya.Count -gt 0) {
  $h = $ya[0]
  if ([Ventana]::IsIconic($h)) { [Ventana]::ShowWindow($h, 9) | Out-Null }
  [Ventana]::SetForegroundWindow($h) | Out-Null
  [Ventana]::Marcar($h, $appId, $icono, "wscript.exe `"$raiz\abrir_panel.vbs`"", 'Panel CH - JARVIS')
  exit 0
}

$edge = Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $edge)) { $edge = Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe' }
Start-Process $edge "--app=$uri"

# Espera la ventana (hasta 20 s) y la marca; se repite unos segundos por si Edge la redibuja
$fin = (Get-Date).AddSeconds(20); $marcada = $false
while ((Get-Date) -lt $fin) {
  Start-Sleep -Milliseconds 400
  foreach ($h in [Ventana]::Buscar($titulo)) {
    [Ventana]::Marcar($h, $appId, $icono, "wscript.exe `"$raiz\abrir_panel.vbs`"", 'Panel CH - JARVIS')
    $marcada = $true
  }
  if ($marcada) { Start-Sleep 2; foreach ($h in [Ventana]::Buscar($titulo)) { [Ventana]::Marcar($h, $appId, $icono, "wscript.exe `"$raiz\abrir_panel.vbs`"", 'Panel CH - JARVIS') }; break }
}

