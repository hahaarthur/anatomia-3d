# Servidor local simples para testar o app: http://localhost:8080
param([int]$Port = 8080)
$root = $PSScriptRoot
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.webp' = 'image/webp'; '.glb' = 'model/gltf-binary'
}
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Anatomia 3D rodando em http://localhost:$Port"
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
  if ($path -eq '') { $path = 'index.html' }
  $file = [IO.Path]::GetFullPath((Join-Path $root $path))
  $res = $ctx.Response
  # Só para desenvolvimento local: a página _dev/convert.html salva os modelos gerados (models/*.glb, _dev/*.json)
  if ($ctx.Request.HttpMethod -eq 'PUT') {
    if ($file.StartsWith($root) -and ($path -match '^models/[\w-]+\.(glb|json)$' -or $path -match '^_dev/[\w-]+\.json$' -or $path -match '^pecas/[\w.-]+\.(jpg|webp|png|json)$')) {
      $fs = [IO.File]::Create($file); $ctx.Request.InputStream.CopyTo($fs); $fs.Close()
      $res.StatusCode = 201
    } else { $res.StatusCode = 403 }
    $res.Close(); continue
  }
  if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
    $bytes = [IO.File]::ReadAllBytes($file)
    $ext = [IO.Path]::GetExtension($file).ToLower()
    $res.ContentType = if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' }
    $res.Headers.Add('Cache-Control', 'no-cache')
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } else {
    $res.StatusCode = 404
  }
  $res.Close()
}
