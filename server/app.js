const express = require('express');
const cors = require('cors');
const path = require('path');

const bookingsRouter = require('./routes/bookings');
const calendarRouter = require('./routes/calendar');
const financesRouter = require('./routes/finances');
const settingsRouter = require('./routes/settings');
const templatesRouter = require('./routes/templates');

const app = express();
const PORT = process.env.PORT || 3000;

// Les rutes privades demanen una sessió vàlida de Supabase Auth del compte de l'hostal
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://jzehbzjcwbahldmattbt.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'sb_publishable_AKIgnEw9PT2Sknj4WnaqoQ_dC1z7zNv';
const LOGIN_EMAIL = 'info@hostalsomnis.cat';

async function requireAuth(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : req.headers['x-auth-token'];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Accés no autoritzat. Cal autenticació per accedir a aquesta ruta.'
    });
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000)
    });
    const user = response.ok ? await response.json() : null;
    if (user && user.email === LOGIN_EMAIL) return next();
  } catch (err) {
    return res.status(503).json({ success: false, error: 'No s\'ha pogut comprovar la sessió.' });
  }

  return res.status(403).json({ success: false, error: 'Credencials no vàlides.' });
}

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos del frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// Rutas de API
// Sincronització de Calendaris OTA (exportació .ics pública per a Booking/Airbnb, sync protegit)
app.use('/api/calendar', (req, res, next) => {
  if (req.path.startsWith('/export/')) {
    return next();
  }
  return requireAuth(req, res, next);
}, calendarRouter);

app.use('/api/bookings', requireAuth, bookingsRouter);
app.use('/api/finances', requireAuth, financesRouter);
app.use('/api/settings', requireAuth, settingsRouter);
app.use('/api/templates', requireAuth, templatesRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Hostal Somnis Súria',
    timestamp: new Date().toISOString()
  });
});

// Redirigir cualquier otra petición al frontend principal
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log('\n======================================================');
  console.log('   HOSTAL SOMNIS - APLICACIÓN DE GESTIÓN (SÚRIA)     ');
  console.log('======================================================');
  console.log(`✓ Servidor iniciado correctamente en el puerto ${PORT}`);
  console.log(`✓ Puedes abrir la aplicación en tu navegador en:`);
  console.log(`  >>> http://localhost:${PORT} <<<`);
  console.log('======================================================\n');
});
