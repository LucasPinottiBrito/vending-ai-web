# Executar a plataforma no Docker

Na pasta `web-platform`, com o Docker Desktop aberto:

```powershell
docker compose config --quiet
docker compose up --build -d
docker compose ps
Invoke-RestMethod http://localhost:3000/api/health
```

Abra `http://localhost:3000`. O frontend encaminha `/api` e `/uploads/products` para o backend na rede interna do Docker. Para diagnóstico no PC, a API também responde em `http://127.0.0.1:4000/health` e o MySQL em `127.0.0.1:3306`.

O Compose carrega os exemplos de ambiente e os arquivos `backend/.env` e `frontend/.env` quando eles existem. O volume `mysql_data` guarda as informações do banco, com schema e seed aplicados no primeiro uso. O diretório `backend/src/uploads/products` guarda as imagens entre reinicializações. `docker compose down` para os serviços e preserva esses dados.

## Acesso pela rede local

Use contas e dados de demonstração em uma rede privada. Antes de liberar o acesso, confira se `backend/.env` contém um `JWT_SECRET` próprio. Para gerar um valor aleatório no PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
[Convert]::ToBase64String($bytes)
```

Use esse valor em `JWT_SECRET` no arquivo local. Trocar o segredo faz as sessões anteriores expirarem.

1. Adicione `WEB_BIND_ADDRESS=0.0.0.0` ao arquivo `web-platform/.env`. As portas diretas 4000 e 3306 continuam acessíveis apenas no PC.
2. Rode `docker compose up --build -d` e use `ipconfig` para descobrir o IPv4 da conexão Wi-Fi ou Ethernet que está na mesma rede que o celular.
3. Abra `http://<IPv4-do-PC>:3000` no segundo dispositivo. Use `http://<IPv4-do-PC>:3000/m/<slug>` como destino do QR Code do catálogo. Se o endereço IP do PC mudar, atualize o QR Code.
4. No segundo dispositivo, abra `/api/health` na porta 3000 e confira o catálogo, as imagens e o login. O navegador guarda sessões por endereço, então entre novamente se antes usou `localhost`. Se o site abrir só no PC, confirme que ambos estão na mesma rede e que a rede Wi-Fi permite comunicação entre dispositivos.

Se o firewall do Windows bloquear o acesso, confirme que a rede da demonstração tem perfil Privado. Em um PowerShell como administrador, libere a porta 3000 para a sub-rede local:

```powershell
New-NetFirewallRule -Name VendingAI-LAN-3000 -DisplayName "Vending AI (LAN 3000)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -Profile Private -RemoteAddress LocalSubnet
```

Para encerrar o acesso pela rede, defina `WEB_BIND_ADDRESS=127.0.0.1` no arquivo `web-platform/.env` e reaplique com `docker compose up -d`. Se criou a regra de firewall, remova-a no PowerShell como administrador:

```powershell
Remove-NetFirewallRule -Name VendingAI-LAN-3000
```
