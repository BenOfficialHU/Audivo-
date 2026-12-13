# Font Awesome – Audivo

## Default (public releases)

`public/js/fa-loader.js` loads **Font Awesome Free 6.5.2** from cdnjs.  
Public installs must not depend on a personal Kit.

## Optional Kit

Set before the loader runs:

```html
<meta name="audivo-fa-kit" content="https://kit.fontawesome.com/YOUR_KIT.js">
```

or `window.AUDIVO_FA_KIT = "…"`. If the Kit fails, Free CDN is used automatically.

## Rules

- No FA npm package
- Navigation / player: `fa-solid`
- Brands only where needed (`fa-brands fa-youtube`)
