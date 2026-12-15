# Páginas comerciales

Las páginas están desactivadas por defecto en el entorno local y en las previsualizaciones. El build de producción de Vercel activa `ENABLE_BUSINESS_PAGES=1` y solo exporta comercios marcados explícitamente con `approvedForPublication: true`. Wrestling All Toys está autorizado; su categoría propuesta permanece pendiente de confirmación y no se muestra.

Para previsualizar localmente en PowerShell:

```powershell
npm ci
$env:ENABLE_BUSINESS_PAGES = '1'
$env:NEXT_PUBLIC_SITE_URL = 'https://yuppi.tecnologia.bo'
npm run build
npm run verify:seo
npm run start
```

Visitar `http://127.0.0.1:4173/negocios/wrestling-all-toys`. La exportación estática genera un HTML por ruta y Vercel sirve las rutas limpias con la configuración existente. El dominio canonical usa la configuración existente de la landing.

Para añadir un comercio, incorporar una entrada en `src/content/businesses.js` y marcar `approvedForPublication: true` únicamente después de obtener autorización para publicar sus datos. Los campos opcionales admiten `logo: { src, alt }`, `images: [{ src, alt }]`, dirección, horarios, URL de catálogo y `socialLinks: [{ label, url }]`. Usar recursos locales y URLs HTTPS verificadas; ajustar la política de seguridad si se autorizan imágenes externas. Sin activar la variable no se exportan páginas comerciales ni aparecen en el sitemap.
