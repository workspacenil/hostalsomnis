/**
 * MÓDULO DE CODIS (CHECK-IN) - HOSTAL SOMNIS
 */

const CodesModule = {
  // Últim codi de la porta: només es desa en aquest dispositiu, mai al núvol
  DOOR_CODE_KEY: 'last_door_code',

  init() {
    this.bindEvents();
    this.restoreDoorCode();
    this.render();
  },

  bindEvents() {
    const numericInputs = [
      { id: 'codigos-porta', max: 6 },
      { id: 'codigos-caixa-codi', max: 4 }
    ];

    numericInputs.forEach(({ id, max }) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', (e) => {
          // Solo números y limitar longitud máxima
          e.target.value = e.target.value.replace(/\D/g, '').slice(0, max);
          if (id === 'codigos-porta') this.saveDoorCode(e.target.value);
          this.generateText();
        });
      }
    });

    const otherInputs = ['codigos-idioma', 'codigos-caixa-num', 'codigos-limpieza'];
    otherInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => this.generateText());
        el.addEventListener('change', () => this.generateText());
      }
    });

    const habContainer = document.getElementById('habitaciones-container');
    if (habContainer) {
      habContainer.addEventListener('change', (e) => {
        if (e.target.classList.contains('habitacion-select')) {
          this.generateText();
        }
      });
    }
  },

  restoreDoorCode() {
    const el = document.getElementById('codigos-porta');
    if (!el) return;
    el.value = String(Store.get(this.DOOR_CODE_KEY, '') || '').replace(/\D/g, '').slice(0, 6);
    this.updateDoorCodeButton();
  },

  saveDoorCode(code) {
    Store.set(this.DOOR_CODE_KEY, code);
    this.updateDoorCodeButton();
  },

  clearDoorCode() {
    const el = document.getElementById('codigos-porta');
    if (el) {
      el.value = '';
      el.focus();
    }
    this.saveDoorCode('');
    this.generateText();
  },

  updateDoorCodeButton() {
    const el = document.getElementById('codigos-porta');
    const btn = document.getElementById('btn-esborrar-porta');
    if (el && btn) btn.hidden = !el.value;
  },

  addRoom() {
    const container = document.getElementById('habitaciones-container');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'habitacion-row';
    row.style.cssText = 'display: flex; gap: 8px; align-items: center;';
    row.innerHTML = `
      <select class="form-select habitacion-select" style="flex: 1;">
        <option value="101">Habitació 101</option>
        <option value="102">Habitació 102</option>
        <option value="201" selected>Habitació 201</option>
        <option value="202">Habitació 202</option>
        <option value="301">Habitació 301</option>
        <option value="302">Habitació 302</option>
      </select>
      <button type="button" class="btn" style="color: var(--danger); border: 1px solid var(--border-color); padding: 6px 12px; font-weight: bold; border-radius: 4px;" title="Eliminar habitació" onclick="this.parentElement.remove(); CodesModule.generateText();">✕</button>
    `;

    container.appendChild(row);
    this.generateText();
  },

  render() {
    this.generateText();
  },

  getFloorText(lang, floorNum) {
    const floors = {
      ca: { '1': '1a planta', '2': '2a planta', '3': '3a planta' },
      es: { '1': '1a planta', '2': '2a planta', '3': '3a planta' },
      en: { '1': '1st floor', '2': '2nd floor', '3': '3rd floor' },
      fr: { '1': 'Etage 1', '2': 'Etage 2', '3': 'Etage 3' }
    };
    return floors[lang][floorNum] || '';
  },
  
  getCleaningText(lang) {
    const texts = {
      ca: '\n\nIMPORTANT: Si cal que netegin l\'habitació, penjar el cartell verd.',
      es: '\n\nIMPORTANTE: Si desean la limpieza de la habitación, colgar el cartel verde.',
      en: '\n\nIf you would like your room to be cleaned, please hang the green sign.',
      fr: '\n\nIMPORTANT : Si vous souhaitez que la chambre soit nettoyée, veuillez accrocher l\'écriteau vert.'
    };
    return texts[lang] || '';
  },

  getBreakfastText(lang, tipo, inicio, fin, precio) {
    if (tipo === 'ofrecer') {
      const drafts = {
        ca: `\n\nOferim servei d'esmorzar (de ${inicio} a ${fin}, ${precio} € per persona).\nSi us ve de gust esmorzar, us agrairem que ens ho feu saber avui abans de les 19 h.`,
        es: `\n\nDisponemos de servicio de desayuno (de ${inicio} a ${fin}, ${precio} € por persona).\nSi les apetece, pueden confirmárnoslo hoy antes de las 19h.`,
        en: `\n\nWe offer a delicious breakfast service (from ${inicio} to ${fin}, €${precio} per person).\nIf you would like to have breakfast with us, please let us know today before 7:00 PM.`,
        fr: `\n\nNous proposons un service de petit-déjeuner (de ${inicio} à ${fin}, ${precio} € par personne).\nSi vous souhaitez prendre le petit-déjeuner avec nous, merci de nous le faire savoir aujourd'hui avant 19 h.`
      };
      return drafts[lang] || drafts['ca'];
    } else {
      const drafts = {
        ca: `\n\nL'esmorzar se serveix a la planta baixa de ${inicio} a ${fin} h. A quina hora us aniria bé esmorzar?`,
        es: `\n\nEl desayuno se sirve en la planta baja de ${inicio} a ${fin} h. ¿A qué hora les iría bien desayunar?`,
        en: `\n\nBreakfast is served on the ground floor from ${inicio} to ${fin} AM. What time would suit you best for breakfast?`,
        fr: `\n\nLe petit-déjeuner est servi au rez-de-chaussée de ${inicio} à ${fin}. À quelle heure souhaiteriez-vous prendre le petit-déjeuner ?`
      };
      return drafts[lang] || drafts['ca'];
    }
  },

  generateText() {
    const lang = document.getElementById('codigos-idioma').value || 'ca';
    const porta = document.getElementById('codigos-porta').value || '______';
    const caixaNum = document.getElementById('codigos-caixa-num').value || '1';
    const caixaCodi = document.getElementById('codigos-caixa-codi').value || '____';
    
    // Obtener todas las habitaciones seleccionadas
    const habitacionSelects = document.querySelectorAll('.habitacion-select');
    const rooms = [];
    habitacionSelects.forEach(sel => {
      if (sel.value) {
        rooms.push({
          num: sel.value,
          planta: sel.value.charAt(0)
        });
      }
    });

    if (rooms.length === 0) {
      rooms.push({ num: '101', planta: '1' });
    }

    let roomsText = '';
    if (lang === 'ca') {
      roomsText = rooms.map(r => `HABITACIÓ ${r.num}  (${this.getFloorText(lang, r.planta)})`).join('\n');
    } else if (lang === 'es') {
      roomsText = rooms.map(r => `Habitación ${r.num}  (${this.getFloorText(lang, r.planta)})`).join('\n');
    } else if (lang === 'en') {
      roomsText = rooms.map(r => `Room: ${r.num}  (${this.getFloorText(lang, r.planta)})`).join('\n');
    } else if (lang === 'fr') {
      roomsText = rooms.map(r => `Chambre : ${r.num}  (${this.getFloorText(lang, r.planta)})`).join('\n');
    }

    const incloureNeteja = document.getElementById('codigos-limpieza').checked;
    const cleaningText = incloureNeteja ? this.getCleaningText(lang) : '';

    const elEsmorzar = document.getElementById('codigos-esmorzar');
    let breakfastText = '';
    if (elEsmorzar && elEsmorzar.checked) {
      const tipo = document.getElementById('esmorzar-ofrecer').checked ? 'ofrecer' : 'recordar';
      const inicio = document.getElementById('esmorzar-inicio').value;
      const fin = document.getElementById('esmorzar-fin').value;
      const precioEl = document.getElementById('esmorzar-precio');
      const precio = precioEl ? precioEl.value : '13';
      breakfastText = this.getBreakfastText(lang, tipo, inicio, fin, precio);
    }

    let text = '';

    if (lang === 'ca') {
      text = `Per accedir, cal marcar al teclat lateral de la porta d’entrada:

el codi  ${porta}   i ✅

La targeta/clau de l’habitació és a les caixes que hi ha darrere de la porta.

Codi per obrir la caixa:

Caixa ${caixaNum}
Codi:  ${caixaCodi} A i girar la rodeta.
${roomsText}

Ara amb la targeta podeu obrir totes dues portes, passeu-la pel lector. Ja no necessiteu el codi.${cleaningText}${breakfastText}

Hora de check-out: 11:30 AM
Podeu tornar la targeta a la mateixa caixa de recollida si la recepció està tancada.

Gràcies 
Hostal Somnis`;
    } else if (lang === 'es') {
      text = `Para acceder se tiene que marcar en el teclado lateral de la puerta de entrada:

código     ${porta}  y ✅

La tarjeta / llave de la habitación está en las cajas de detrás de la puerta.

El código para abrir la caja:

Caja  ${caixaNum}
Código:  ${caixaCodi} A y girar ruedecilla.
${roomsText}

Ahora con la tarjeta puede abrir ambas puertas, pásela por el teclado. Ya no necesita el código.${cleaningText}${breakfastText}

Hora Check out:   11:30 AM 
Si la recepción estuviera cerrada, pueden dejar la tarjeta en la misma caja de recogida.

Gracias 
HOSTAL SOMNIS`;
    } else if (lang === 'en') {
      text = `To access, please use the side keypad by the main entrance door and enter the code: 

${porta}   and ✅

The keycard for the room is in the boxes behind the door.

Code to open the box:

Box ${caixaNum}
Code:  ${caixaCodi} A and turn the wheel.
${roomsText}

Now with the keycard you can open both doors, just tap it on the keypad. You will no longer need the code.${cleaningText}${breakfastText}

Check-out time: 11:30 AM

If reception is closed, you can return your keycard to the same box.

Thank you
Hostal Somnis`;
    } else if (lang === 'fr') {
      text = `Pour entrer, il faut composer sur le clavier situé à côté de la porte principale Code : 

${porta}   et ✅

La carte de la chambre se trouve dans les boîtes derrière la porte principale.

Boîte ${caixaNum}
Code :  ${caixaCodi} A puis tourner la molette
${roomsText}

Vous pouvez désormais ouvrir les deux portes avec la carte, il suffit de la passer sur le lecteur. Vous n'avez plus besoin du code.${cleaningText}${breakfastText}

Heure de check-out : 11:30 AM

En partant, si la réception est fermée, vous pouvez laisser la carte dans la même boîte de dépôt.

Merci
Hostal Somnis`;
    }

    const container = document.getElementById('codigos-resultado');
    if (container) {
      container.innerText = text;
      this.currentText = text; // Guardar en memoria para copiar más fácil
    }
  },

  async copyText() {
    if (!this.currentText) return;

    try {
      await navigator.clipboard.writeText(this.currentText);
      alert('Missatge copiat al porta-retalls!');
    } catch (err) {
      // Fallback manual si falla la API del portapapeles
      const tempTextArea = document.createElement("textarea");
      tempTextArea.value = this.currentText;
      document.body.appendChild(tempTextArea);
      tempTextArea.select();
      document.execCommand("copy");
      document.body.removeChild(tempTextArea);
      alert('Missatge copiat al porta-retalls!');
    }
  },

  loadFromBooking(bookingData) {
    if (!bookingData) return;

    // 1. Netejar el contenidor d'habitacions
    const container = document.getElementById('habitaciones-container');
    if (container) {
      container.innerHTML = '';

      // Determinar habitació exacta de la reserva (ex: '302' o '101')
      const rawRoom = String(bookingData.room || bookingData.roomId || '101');
      let targetRoom = '101';
      for (const r of ['101', '102', '201', '202', '301', '302']) {
        if (rawRoom.includes(r)) {
          targetRoom = r;
          break;
        }
      }

      const row = document.createElement('div');
      row.className = 'habitacion-row';
      row.style.cssText = 'display: flex; gap: 8px; align-items: center;';
      row.innerHTML = `
        <select class="form-select habitacion-select" style="flex: 1;">
          <option value="101" ${targetRoom === '101' ? 'selected' : ''}>Habitació 101</option>
          <option value="102" ${targetRoom === '102' ? 'selected' : ''}>Habitació 102</option>
          <option value="201" ${targetRoom === '201' ? 'selected' : ''}>Habitació 201</option>
          <option value="202" ${targetRoom === '202' ? 'selected' : ''}>Habitació 202</option>
          <option value="301" ${targetRoom === '301' ? 'selected' : ''}>Habitació 301</option>
          <option value="302" ${targetRoom === '302' ? 'selected' : ''}>Habitació 302</option>
        </select>
      `;
      container.appendChild(row);
    }

    // 2. Gestionar l'esmorzar
    const esmorzarCb = document.getElementById('codigos-esmorzar');
    if (esmorzarCb) {
      esmorzarCb.checked = true;
    }
    const esmorzarOptions = document.getElementById('esmorzar-options');
    if (esmorzarOptions) {
      esmorzarOptions.style.display = 'block';
    }

    const radioRecordar = document.getElementById('esmorzar-recordar');
    const radioOfrecer = document.getElementById('esmorzar-ofrecer');

    if (bookingData.mealPlan === 'AD') {
      if (radioRecordar) radioRecordar.checked = true;
    } else {
      if (radioOfrecer) radioOfrecer.checked = true;
      const settings = (window.Store && Store.get('settings')) || {};
      const defaultBreakfastPrice = settings.defaultBreakfastPrice || 8;
      const precioInput = document.getElementById('esmorzar-precio');
      if (precioInput) {
        precioInput.value = defaultBreakfastPrice;
      }
    }

    // 3. Posar el focus automàticament a #codigos-porta
    const portaInput = document.getElementById('codigos-porta');
    if (portaInput) {
      setTimeout(() => {
        portaInput.focus();
        portaInput.select();
      }, 100);
    }

    // 4. Executar generateText() perquè el missatge es generi a l'instant
    this.generateText();
  }
};

window.CodesModule = CodesModule;
