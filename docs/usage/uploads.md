# Uploads

Este guia descreve o upload local de imagens de produtos.

## Pasta de Upload

Imagens de produtos sao salvas em:

```txt
backend/src/uploads/products
```

No Docker Compose, o diretório pai é montado no contêiner do backend:

```txt
./backend/src/uploads:/app/src/uploads
```

As imagens são mantidas no mesmo caminho no host entre recriações do contêiner. O backend recria a subpasta `products`, se ela estiver ausente, antes de gravar uma nova imagem.

## Variaveis

Backend:

```env
UPLOAD_DIR=src/uploads/products
PUBLIC_UPLOAD_BASE_URL=http://localhost:4000/uploads/products
```

`UPLOAD_DIR` define a pasta fisica. `PUBLIC_UPLOAD_BASE_URL` define a URL usada no campo `image_url` retornado pela API.

## Endpoint

```txt
POST /api/products/:id/image
```

Requisitos:

- usuario autenticado;
- role `ADMIN`;
- `multipart/form-data`;
- campo `image`.

Exemplo com curl:

```bash
curl -X POST http://localhost:4000/api/products/1/image \
  -H "Authorization: Bearer <admin-token>" \
  -F "image=@./produto.png"
```

## Tipos Aceitos

- JPEG: `image/jpeg`
- PNG: `image/png`
- WebP: `image/webp`

Limite atual:

```txt
2 MB
```

## Persistencia no MySQL

O caminho publico e salvo em `products.image_path`:

```txt
/uploads/products/1710000000000-produto.png
```

A API também retorna `image_url`, montada a partir de `PUBLIC_UPLOAD_BASE_URL`. O frontend usa o caminho relativo do arquivo para carregá-lo na mesma origem da página, inclusive pelo IP na rede local.

## Servir Arquivos

O Express serve arquivos estaticos em:

```txt
GET /uploads/products/<arquivo>
```

Exemplo:

```txt
http://localhost:3000/uploads/products/1710000000000-produto.png
```

## Logs

Upload de imagem atualiza `products.image_path` e registra `UPDATE` no MongoDB com `before`, `after` e `changed_fields`.
