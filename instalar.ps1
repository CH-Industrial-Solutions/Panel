# Instalador del Panel CH. No requiere permisos de administrador.
Add-Type -AssemblyName System.Windows.Forms
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$utf8 = New-Object System.Text.UTF8Encoding $false

# 1) Carpeta de fondos
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = 'Elige la carpeta con las imagenes de fondo del panel'
$dlg.ShowNewFolderButton = $true
if ($dlg.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { Write-Host 'Instalacion cancelada.'; exit 1 }
$carpeta = $dlg.SelectedPath

# 2) Lista de imagenes (si no hay, se usan las predeterminadas)
$imgs = @(Get-ChildItem -LiteralPath $carpeta -File |
  Where-Object { $_.Extension -match '^\.(jpg|jpeg|png|webp|bmp)$' } |
  ForEach-Object { ([System.Uri]$_.FullName).AbsoluteUri })
if ($imgs.Count -eq 0) {
  Write-Host 'La carpeta no tiene imagenes: se usaran las predeterminadas.'
  $imgs = @(Get-ChildItem -LiteralPath (Join-Path $raiz 'assets\fondos-predeterminados') -File |
    ForEach-Object { 'assets/fondos-predeterminados/' + $_.Name })
}
$lineas = $imgs | ForEach-Object { '  "' + $_ + '",' }
$js = "// Fondos del panel. Generado por instalar.bat (carpeta: $carpeta)`r`nwindow.FONDOS = [`r`n" + ($lineas -join "`r`n") + "`r`n];`r`n"
[System.IO.File]::WriteAllText((Join-Path $raiz 'fondos.js'), $js, $utf8)

# 3) Archivo de frases (solo si no existe, para no borrar lo que editaste)
$frases = Join-Path $raiz 'frases.js'
if (-not (Test-Path $frases)) {
  [System.IO.File]::WriteAllText($frases, "window.FRASES_USUARIO = [`r`n  { t: `"Para ti, señor, siempre.`", a: `"For you, sir, always.`" },`r`n];`r`n", $utf8)
}

# 4) Acceso directo en el escritorio: abre Edge con el panel como pestaña
$edge = Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $edge)) { $edge = Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe' }
$uri = ([System.Uri](Join-Path $raiz 'index.html')).AbsoluteUri
$escritorio = [Environment]::GetFolderPath('Desktop')
$ws = New-Object -ComObject WScript.Shell
$acc = $ws.CreateShortcut((Join-Path $escritorio 'Panel CH.lnk'))
# Se abre con abrir_panel.vbs: lanza Edge en modo app y pone el icono JARVIS en la ventana y la barra de tareas
$acc.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$acc.Arguments = "`"$(Join-Path $raiz 'abrir_panel.vbs')`""
$acc.WorkingDirectory = $raiz
$icono = Join-Path $raiz 'assets\icono-jarvis.ico'
$acc.IconLocation = if (Test-Path $icono) { "$icono,0" } else { "$edge,0" }
$acc.Save()
Write-Host "Listo. Acceso directo creado en: $escritorio\Panel CH.lnk"
