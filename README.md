# Donna

App del móvil para apuntar tareas por voz y ver pendientes, planes y propuestas. Se instala desde Chrome.

- `frases.js`: convierte lo dictado en tareas (día, hora, importancia, dificultad) con reglas, sin IA.
- `app.js`: pantallas, voz, cola sin conexión y acceso a Supabase.
- Los datos están en Supabase y solo los ve el usuario de Dani (reglas RLS). La clave de `config.js` es la pública.
- Al cambiar algo, sube el número de `VERSION` en `sw.js`.
