/**
 * APLICACIÓN DE GESTIÓN SENCILLA - HOSTAL SOMNIS (SÚRIA)
 * Lógica principal, navegación y estado global
 */

const App = {
  settings: null,

  // Inicialización
  init() {
    Store.initDefaults(); // Asegurar defaults locales
    this.checkAuth();
  },

  // La contrasenya la comprova Supabase Auth, no el navegador
  checkAuth() {
    // Restes del sistema antic, on la contrasenya es comprovava al navegador
    localStorage.removeItem('hostalsomnis_auth_granted');
    localStorage.removeItem('hostalsomnis_auth_token');

    const client = CloudSync.authClient();
    if (client) {
      client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') this.showLogin();
      });
    }

    // Amb sessió desada s'entra a l'instant (també sense internet); si ha caducat, arriba SIGNED_OUT
    if (CloudSync.hasStoredSession()) {
      this.showApp();
    } else {
      this.showLogin();
    }
  },

  showLogin() {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('main-app').style.display = 'none';
  },

  async handleLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    const pwdInput = document.getElementById('login-password');
    const err = document.getElementById('login-error');
    const btn = document.querySelector('#login-screen button[type="submit"]');

    if (err) err.style.display = 'none';
    if (btn) btn.disabled = true;

    let result = 'error';
    try {
      result = await CloudSync.login(pwdInput ? pwdInput.value : '');
    } catch (errCatch) {
      console.error('Error verificant credencials:', errCatch);
    }

    if (btn) btn.disabled = false;
    if (result === 'ok') {
      if (pwdInput) pwdInput.value = '';
      this.showApp();
      return;
    }
    if (result === 'invalid' && pwdInput) pwdInput.value = '';
    if (err) {
      err.textContent = result === 'invalid'
        ? 'Contrasenya incorrecta'
        : 'No s\'ha pogut connectar. Revisa internet i torna-ho a provar en uns minuts.';
      err.style.display = 'block';
    }
  },

  showApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    
    // Si es torna a entrar sense recarregar, els mòduls ja estan en marxa
    if (this.started) {
      if (window.CloudSync) CloudSync.init();
      return;
    }
    this.started = true;

    this.setupNavigation();
    
    // Inicializar submódulos si existen
    if (window.CloudSync) CloudSync.init();
    if (window.MailsModule) MailsModule.init();
    if (window.CheckinModule) CheckinModule.init();
    if (window.CodesModule) CodesModule.init();
    if (window.SettingsModule) SettingsModule.init();
    if (window.CalendarModule) CalendarModule.init();
    
    // Cargar la vista por defecto (codis primero)
    this.switchView('codigos');
  },

  // Gestión del sidebar responsivo
  toggleSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    if (sidebar) {
      sidebar.classList.toggle('collapsed');
    }
  },

  // Gestión de pestañas de navegación
  setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const viewId = e.currentTarget.getAttribute('data-view');
        this.switchView(viewId);
        
        // En móvil, cerrar el sidebar automáticamente tras hacer clic en un enlace
        if (window.innerWidth <= 768) {
          const sidebar = document.getElementById('app-sidebar');
          if (sidebar && !sidebar.classList.contains('collapsed')) {
            sidebar.classList.add('collapsed');
          }
        }
      });
    });
  },

  switchView(viewName) {
    // Desactivar todas las pestañas y secciones
    document.querySelectorAll('.nav-item').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));

    // Activar la seleccionada
    const activeTab = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    const activeSection = document.getElementById(`view-${viewName}`);

    if (activeTab) activeTab.classList.add('active');
    if (activeSection) activeSection.classList.add('active');

    // Refrescar contenido según vista
    if (viewName === 'mails' && window.MailsModule) {
      MailsModule.render();
    } else if (viewName === 'codigos' && window.CodesModule) {
      CodesModule.render();
    } else if (viewName === 'checkin' && window.CheckinModule) {
      CheckinModule.render();
    } else if (viewName === 'ajustes' && window.SettingsModule) {
      SettingsModule.render();
    } else if (viewName === 'calendari' && window.CalendarModule) {
      CalendarModule.render();
    }

    // Scroll arriba
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  // Formateador de moneda en Euros
  formatMoney(amount) {
    const num = parseFloat(amount) || 0;
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: 'EUR'
    }).format(num);
  },

  // Formateador de fechas para humanos
  formatDateReadable(dateStr) {
    if (!dateStr) return '-';
    try {
      const [y, m, d] = dateStr.split('-');
      const date = new Date(y, parseInt(m) - 1, d);
      return new Intl.DateTimeFormat('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(date);
    } catch {
      return dateStr;
    }
  }
};

/**
 * PANTALLA DE CARGA CON VÍDEO (SPLASH INTRO)
 */
const SplashModule = {
  dismissed: false,

  init() {
    const splash = document.getElementById('splash-screen');
    const video = document.getElementById('splash-video');
    if (!splash) return;

    if (!video) {
      this.dismiss();
      return;
    }

    // Al finalizar el vídeo normalmente
    video.addEventListener('ended', () => {
      this.dismiss();
    });

    // En caso de error de reproducción o carga del archivo
    video.addEventListener('error', () => {
      this.dismiss();
    });

    // Permitir saltar con la tecla Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.dismiss();
      }
    });

    // Sincronizar dinámicamente el color de fondo exacto renderizado por el reproductor
    const handleSyncBg = () => this.syncBgColor();
    video.addEventListener('loadeddata', handleSyncBg);
    video.addEventListener('play', handleSyncBg);
    video.addEventListener('timeupdate', handleSyncBg, { once: true });

    // Iniciar reproducción (muted para garantizar autoplay en todos los navegadores móviles y escritorio)
    video.muted = true;
    video.volume = 0;
    splash.addEventListener('click', function() { SplashModule.dismiss(); });
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn('Autoplay bloqueado o demorado:', err);
        // Fallback de seguridad si no puede reproducir
        setTimeout(() => this.dismiss(), 2000);
      });
    }

    // Temporitzador de seguretat màxim (2.6s) després d'escurçar el vídeo a 2s
    setTimeout(() => {
      this.dismiss();
    }, 2600);
  },

  syncBgColor() {
    try {
      const video = document.getElementById('splash-video');
      const splash = document.getElementById('splash-screen');
      const container = document.querySelector('.splash-container');
      if (!video || !splash) return;

      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, 16, 16);
      const p = ctx.getImageData(2, 2, 1, 1).data;
      if (p && p.length >= 3 && p[0] > 200) {
        const color = `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
        splash.style.backgroundColor = color;
        if (container) container.style.backgroundColor = color;
        video.style.backgroundColor = color;
      }
    } catch (e) {}
  },

  toggleAudio() { /* so silenciat sempre */ },

  dismiss() {
    if (this.dismissed) return;
    this.dismissed = true;

    const splash = document.getElementById('splash-screen');
    const video = document.getElementById('splash-video');
    if (splash) {
      splash.classList.add('splash-fade-out');
      setTimeout(() => {
        splash.style.display = 'none';
        if (video) {
          try { video.pause(); } catch(e) {}
        }
      }, 600);
    }
  }
};

window.SplashModule = SplashModule;

document.addEventListener('DOMContentLoaded', () => {
  SplashModule.init();
  App.init();
});

