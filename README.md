# ShopEZ Backend API

Express and MongoDB API for the ShopEZ e-commerce storefront.

## Stack

- Node.js and Express
- MongoDB with Mongoose
- JWT access tokens
- Rotating, HTTP-only refresh-token sessions
- bcrypt password hashing

## Local development

```bash
npm install
cp .env.example .env
npm run dev
```

Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` and optional token lifetime settings in `.env`. Do not commit real secrets.

## Endpoints

| Area | Base path |
| --- | --- |
| Health | `GET /api/health` |
| Authentication and sessions | `/api/v1/auth` |
| Products and categories | `/api/v1/products` |
| Customer profiles and admin users | `/api/v1/users` |
| Cart | `/api/v1/cart` |
| Orders | `/api/v1/orders` |
| Wishlist | `/api/v1/wishlist` |

## Product discovery

`GET /api/v1/products` supports `search`, `category`, `brand`, `minPrice`, `maxPrice`, and `sort`.

Sort values: `newest`, `price_asc`, `price_desc`, `rating`, and `discount`.

Optional pagination is enabled by supplying `page` or `limit`:

```http
GET /api/v1/products?search=watch&sort=price_asc&page=1&limit=24
```

Paginated responses include `pagination.page`, `limit`, `total`, `pages`, `hasNextPage` and `hasPreviousPage`. Existing callers that omit pagination continue receiving the full `products` array.

## Deployment

The repository includes a Vercel entry point in `api/index.js`. Configure the same environment variables in the deployment environment and allow the storefront origin through `CLIENT_URL`.
