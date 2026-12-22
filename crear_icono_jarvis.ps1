# Genera assets/icono-jarvis.ico (y .png) : nucleo de IA estilo JARVIS en cian electrico.
Add-Type -AssemblyName System.Drawing
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path

function Dibujar([int]$S) {
  $bmp = New-Object System.Drawing.Bitmap $S, $S, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.Clear([System.Drawing.Color]::Transparent)
  $c = $S / 2.0
  $cian = [System.Drawing.Color]::FromArgb(255, 0, 240, 255)
  function Col($a, $r = 0, $gg = 240, $b = 255) { [System.Drawing.Color]::FromArgb([int]$a, $r, $gg, $b) }

  # Disco de fondo azul noche con degradado radial
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddEllipse([float]($S*0.02), [float]($S*0.02), [float]($S*0.96), [float]($S*0.96))
  $br = New-Object System.Drawing.Drawing2D.PathGradientBrush $p
  $br.CenterColor = [System.Drawing.Color]::FromArgb(255, 4, 40, 70)
  $br.SurroundColors = @([System.Drawing.Color]::FromArgb(255, 1, 8, 18))
  $g.FillPath($br, $p)

  # Halo exterior
  $g.DrawEllipse((New-Object System.Drawing.Pen (Col 90), ([float]($S*0.035))), [float]($S*0.04), [float]($S*0.04), [float]($S*0.92), [float]($S*0.92))
  $g.DrawEllipse((New-Object System.Drawing.Pen (Col 255), ([float][Math]::Max(1, $S*0.018))), [float]($S*0.05), [float]($S*0.05), [float]($S*0.90), [float]($S*0.90))

  # Anillo segmentado (arcos)
  $r1 = $S*0.36; $pen1 = New-Object System.Drawing.Pen $cian, ([float][Math]::Max(1.5, $S*0.05))
  foreach ($a in 0, 90, 180, 270) { $g.DrawArc($pen1, [float]($c-$r1), [float]($c-$r1), [float]($r1*2), [float]($r1*2), [float]($a+12), [float]62) }

  # Marcas tipo reloj (solo en tamanos grandes)
  if ($S -ge 48) {
    $rt1 = $S*0.27; $rt2 = $S*0.30; $pt = New-Object System.Drawing.Pen (Col 200), ([float][Math]::Max(1, $S*0.012))
    for ($i = 0; $i -lt 36; $i++) {
      $ang = $i * 10 * [Math]::PI / 180
      $g.DrawLine($pt, [float]($c + $rt1*[Math]::Cos($ang)), [float]($c + $rt1*[Math]::Sin($ang)), [float]($c + $rt2*[Math]::Cos($ang)), [float]($c + $rt2*[Math]::Sin($ang)))
    }
  }

  # Triangulo de IA (nodos conectados)
  $rn = $S*0.20; $nodos = @()
  foreach ($k in 0..2) { $ang = (-90 + $k*120) * [Math]::PI / 180; $nodos += ,@(($c + $rn*[Math]::Cos($ang)), ($c + $rn*[Math]::Sin($ang))) }
  $pl = New-Object System.Drawing.Pen (Col 230), ([float][Math]::Max(1, $S*0.022))
  foreach ($k in 0..2) { $a = $nodos[$k]; $b = $nodos[($k+1)%3]; $g.DrawLine($pl, [float]$a[0], [float]$a[1], [float]$b[0], [float]$b[1]); $g.DrawLine($pl, [float]$a[0], [float]$a[1], [float]$c, [float]$c) }
  $rn2 = [Math]::Max(1.5, $S*0.035)
  foreach ($n in $nodos) { $g.FillEllipse((New-Object System.Drawing.SolidBrush $cian), [float]($n[0]-$rn2), [float]($n[1]-$rn2), [float]($rn2*2), [float]($rn2*2)) }

  # Nucleo brillante
  $rc = $S*0.13
  $pc = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pc.AddEllipse([float]($c-$rc*1.6), [float]($c-$rc*1.6), [float]($rc*3.2), [float]($rc*3.2))
  $bc = New-Object System.Drawing.Drawing2D.PathGradientBrush $pc
  $bc.CenterColor = [System.Drawing.Color]::White
  $bc.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 0, 200, 255))
  $bc.FocusScales = New-Object System.Drawing.PointF 0.25, 0.25
  $g.FillPath($bc, $pc)
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 200, 255, 255))), [float]($c-$rc*0.5), [float]($c-$rc*0.5), [float]($rc), [float]($rc))
  $g.Dispose()
  return $bmp
}

$tamanos = 256, 128, 64, 48, 32, 24, 16
$pngs = @()
foreach ($s in $tamanos) {
  $ms = New-Object System.IO.MemoryStream
  $b = Dibujar $s; $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  if ($s -eq 256) { $b.Save((Join-Path $raiz 'assets\icono-jarvis.png'), [System.Drawing.Imaging.ImageFormat]::Png) }
  $b.Dispose(); $pngs += ,$ms.ToArray()
}
# Archivo .ico con entradas PNG
$out = New-Object System.IO.MemoryStream; $w = New-Object System.IO.BinaryWriter $out
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$tamanos.Count)
$off = 6 + 16 * $tamanos.Count
for ($i = 0; $i -lt $tamanos.Count; $i++) {
  $s = $tamanos[$i]; $d = if ($s -ge 256) { 0 } else { $s }
  $w.Write([byte]$d); $w.Write([byte]$d); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$pngs[$i].Length); $w.Write([uint32]$off)
  $off += $pngs[$i].Length
}
foreach ($p in $pngs) { $w.Write($p) }
[System.IO.File]::WriteAllBytes((Join-Path $raiz 'assets\icono-jarvis.ico'), $out.ToArray())
Write-Host "Icono creado: assets\icono-jarvis.ico"
