# Olivia · Bci — Demo en la nube

Demo de asistente bancaria con avatar en vivo (HeyGen LiveAvatar + voz ElevenLabs), lista para publicarse en Render.

## Contenido
- `server.js` — servidor (sin dependencias). Lee la configuración desde variables de entorno.
- `public/index.html` — la app (versión 2).
- `public/liveavatar-sdk.js` — SDK oficial de LiveAvatar para navegador.

## Variables de entorno (en Render → Environment)
| Variable | Obligatoria | Valor |
|---|---|---|
| `LIVEAVATAR_API_KEY` | Sí | API key de LiveAvatar |
| `AVATAR_ID` | Sí | `avatarId` de tu config.json |
| `VOICE_ID` | Sí | `voiceId` de tu config.json (voz Marcela vinculada) |
| `CONTEXT_ID` | Sí | `contextId` de tu config.json |
| `ASSISTANT_NAME` | No | `Olivia` |
| `AVATAR_PREVIEW` | No | `avatarPreview` de tu config.json |
| `VOICE_PROVIDER` | Sí (Marcela) | `elevenLabs` |
| `VOICE_MODEL` | No | `eleven_multilingual_v2` |
| `VOICE_SPEED` | No | `1.08` |
| `DEMO_USER` | No | Usuario de acceso (por defecto `bci`) |
| `DEMO_PASSWORD` | Sí | Clave para entrar a la demo |
| `MAX_SESSIONS_PER_HOUR` | No | Máximo de llamadas por hora (por defecto 20) |
| `MAX_SESSION_SECONDS` | No | Duración máxima de cada llamada (por defecto 600) |

Nunca subas `config.json` al repositorio: contiene tus claves.

## Uso local
`node server.js` y abrir http://localhost:3000 (si no hay `DEMO_PASSWORD`, entra sin clave).
