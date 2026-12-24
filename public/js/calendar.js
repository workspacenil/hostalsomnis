/**
 * MÒDUL DE CALENDARI - HOSTAL SOMNIS (SÚRIA)
 * Visualització d'ocupació per dia i gestió de les 6 habitacions reals.
 * 101, 102, 201, 202, 301, 302.
 * Especialment dissenyat per a la mare: molt clar, gran, senzill i robust.
 */

const CalendarModule = {
  viewDate: null,     // Data de referència del mes que s'està visualitzant (Date)
  selectedDate: null, // Data seleccionada en format 'YYYY-MM-DD'
  currentEditBookingId: null,
  currentQuickCodeBooking: null,
  currentQuickCodeLang: 'ca',
  currentQuickCodesText: '',

  // Les 6 habitacions reals de Hostal Somnis (Súria)
  ROOMS: [
    { id: '101', name: 'Habitació 101', floor: 1, floorLabel: '1a Planta' },
    { id: '102', name: 'Habitació 102', floor: 1, floorLabel: '1a Planta' },
    { id: '201', name: 'Habitació 201', floor: 2, floorLabel: '2a Planta' },
    { id: '202', name: 'Habitació 202', floor: 2, floorLabel: '2a Planta' },
    { id: '301', name: 'Habitació 301', floor: 3, floorLabel: '3a Planta' },
    { id: '302', name: 'Habitació 302', floor: 3, floorLabel: '3a Planta' }
  ],

  MONTH_NAMES: [
    'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny',
    'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'
  ],

  DAY_NAMES_WEEKDAY: ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'],

  DAY_NAMES_FULL: [
    'Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'
  ],

  init() {
    const today = new Date();
    this.viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
    this.selectedDate = this.formatDateIso(today);

    // Suport per a la tecla 'Escape' per tancar els modals
    if (!this._escapeBound) {
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'Esc') {
          const codesModal = document.getElementById('calendar-codes-modal');
          if (codesModal && codesModal.style.display !== 'none') {
            this.closeCodesModal();
            return;
          }
          const modal = document.getElementById('calendar-booking-modal');
          if (modal && modal.style.display !== 'none') {
            this.closeModal();
          }
        }
      });
      this._escapeBound = true;
    }

    // Auto-sincronització periòdica silenciosa de Booking i Airbnb (cada 15 minuts i en carregar)
    if (!this._otaInterval) {
      setTimeout(() => {
        const settings = (window.Store && Store.get('settings')) || {};
        const otaSync = settings.ota_sync || {};
        const hasFeeds = Object.values(otaSync).some(r => r && (r.airbnbUrl || r.bookingUrl));
        if (hasFeeds) {
          this.syncOta(true);
        }
      }, 2500);

      this._otaInterval = setInterval(() => {
        const settings = (window.Store && Store.get('settings')) || {};
        const otaSync = settings.ota_sync || {};
        const hasFeeds = Object.values(otaSync).some(r => r && (r.airbnbUrl || r.bookingUrl));
        if (hasFeeds) {
          this.syncOta(true);
        }
      }, 15 * 60 * 1000);
    }
  },

  formatDateIso(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  parseDate(dateStr) {
    if (!dateStr) return new Date();
    const parts = dateStr.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  },

  formatDateLongReadable(dateStr) {
    if (!dateStr) return '';
    const date = this.parseDate(dateStr);
    const dayOfWeek = this.DAY_NAMES_FULL[date.getDay()];
    const dayNum = date.getDate();
    const month = this.MONTH_NAMES[date.getMonth()].toLowerCase();
    const year = date.getFullYear();
    return `${dayOfWeek}, ${dayNum} de ${month} de ${year}`;
  },

  prevMonth() {
    if (!this.viewDate) this.init();
    this.viewDate.setMonth(this.viewDate.getMonth() - 1);
    this.render();
  },

  nextMonth() {
    if (!this.viewDate) this.init();
    this.viewDate.setMonth(this.viewDate.getMonth() + 1);
    this.render();
  },

  goToToday() {
    const today = new Date();
    this.viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
    this.selectedDate = this.formatDateIso(today);
    this.render();
  },

  selectDate(dateStr) {
    this.selectedDate = dateStr;
    const d = this.parseDate(dateStr);
    if (this.viewDate && (d.getMonth() !== this.viewDate.getMonth() || d.getFullYear() !== this.viewDate.getFullYear())) {
      this.viewDate = new Date(d.getFullYear(), d.getMonth(), 1);
    }
    this.render();
  },

  // Coincidència tolerant d'habitacions per número o nom
  matchesRoom(booking, roomId) {
    if (!booking) return false;
    const bRoom = String(booking.room || booking.roomId || '').trim();
    if (bRoom === roomId) return true;
    if (bRoom.includes(roomId)) return true;

    const legacyMap = {
      'hab-1': '101', 'hab-2': '102', 'hab-3': '201', 'hab-4': '202', 'hab-5': '301', 'hab-6': '302',
      'Habitación 1': '101', 'Habitación 2': '102', 'Habitación 3': '201', 'Habitación 4': '202', 'Habitación 5': '301', 'Habitación 6': '302'
    };
    for (const [legacy, mapped] of Object.entries(legacyMap)) {
      if (mapped === roomId && bRoom.includes(legacy)) return true;
    }
    return false;
  },

  // Consulta l'estat d'una habitació en una data determinada
  getRoomStatusForDate(roomId, dateStr, bookings) {
    const activeBookings = bookings.filter(b => {
      const st = (b.status || '').toLowerCase();
      return st !== 'cancelada' && st !== 'cancel·lada' && this.matchesRoom(b, roomId);
    });

    // Dorm aquella nit: dateStr >= checkIn && dateStr < checkOut
    const staying = activeBookings.find(b => dateStr >= b.checkIn && dateStr < b.checkOut);

    // Entrada avui
    const checkIn = activeBookings.find(b => b.checkIn === dateStr);

    // Sortida avui
    const checkOut = activeBookings.find(b => b.checkOut === dateStr);

    return {
      isOccupied: Boolean(staying),
      booking: staying || null,
      isCheckIn: Boolean(checkIn),
      checkInBooking: checkIn || null,
      isCheckOut: Boolean(checkOut),
      checkOutBooking: checkOut || null
    };
  },

  // Resum general del dia
  getDaySummary(dateStr, bookings) {
    let occupiedCount = 0;
    let checkInCount = 0;
    let checkOutCount = 0;
    const movementItems = [];

    this.ROOMS.forEach(room => {
      const status = this.getRoomStatusForDate(room.id, dateStr, bookings);
      if (status.isOccupied) occupiedCount++;
      if (status.isCheckIn) {
        checkInCount++;
        movementItems.push({
          type: 'in',
          room: room.name,
          guestName: status.checkInBooking.guestName || 'Hoste',
          phone: status.checkInBooking.guestPhone || '',
          bookingId: status.checkInBooking.id
        });
      }
      if (status.isCheckOut) {
        checkOutCount++;
        movementItems.push({
          type: 'out',
          room: room.name,
          guestName: status.checkOutBooking.guestName || 'Hoste',
          phone: status.checkOutBooking.guestPhone || '',
          bookingId: status.checkOutBooking.id
        });
      }
    });

    return {
      occupiedCount,
      freeCount: this.ROOMS.length - occupiedCount,
      checkInCount,
      checkOutCount,
      hasMovement: occupiedCount > 0 || checkInCount > 0 || checkOutCount > 0,
      movementItems
    };
  },

  render() {
    if (!this.viewDate) this.init();

    const bookings = (window.Store && Store.get('bookings')) || [];
    const todayStr = this.formatDateIso(new Date());

    const year = this.viewDate.getFullYear();
    const month = this.viewDate.getMonth();
    const monthName = this.MONTH_NAMES[month];

    // Actualitzar títol del mes
    const titleEl = document.getElementById('calendar-month-title');
    if (titleEl) {
      titleEl.innerHTML = `${monthName} <span style="font-weight: 400; color: var(--text-muted);">${year}</span>`;
    }

    // Càlcul de columnes i dies
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDateOfMonth = new Date(year, month + 1, 0).getDate();
    const lastDateOfPrevMonth = new Date(year, month, 0).getDate();

    // Dl = 0, Dt = 1, ..., Dg = 6
    let startDayCol = firstDayOfMonth.getDay() - 1;
    if (startDayCol < 0) startDayCol = 6;

    let daysHtml = '';

    // Dies buits / mes anterior
    for (let i = startDayCol - 1; i >= 0; i--) {
      const prevDayNum = lastDateOfPrevMonth - i;
      const prevDate = new Date(year, month - 1, prevDayNum);
      const prevDateStr = this.formatDateIso(prevDate);
      daysHtml += `
        <div class="calendar-day other-month" onclick="CalendarModule.selectDate('${prevDateStr}')">
          <span class="day-number">${prevDayNum}</span>
          <div class="cal-dots-row"></div>
        </div>
      `;
    }

    // Dies del mes
    for (let day = 1; day <= lastDateOfMonth; day++) {
      const dateObj = new Date(year, month, day);
      const dateStr = this.formatDateIso(dateObj);
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === this.selectedDate;
      const summary = this.getDaySummary(dateStr, bookings);
      const isFull = summary.occupiedCount === 6;

      let dotsHtml = '';
      if (isFull) {
        dotsHtml = `<span class="day-badge-ple day-occupancy-pill full-red" title="Ple: 6 de 6 habitacions ocupades">Ple</span>`;
      } else {
        if (summary.occupiedCount > 0) {
          dotsHtml += `<span class="cal-dot occupied" title="${summary.occupiedCount} de 6 hab. ocupades"></span>`;
        }
        if (summary.checkInCount > 0 || summary.checkOutCount > 0) {
          dotsHtml += `<span class="cal-dot movement" title="${summary.checkInCount} arribada/es, ${summary.checkOutCount} sortida/es"></span>`;
        }
      }

      daysHtml += `
        <div class="calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isFull ? 'day-full' : ''}" onclick="CalendarModule.selectDate('${dateStr}')">
          <span class="day-number ${isToday ? 'today-circle' : ''}">${day}</span>
          <div class="cal-dots-row ${isFull ? 'has-ple-badge' : ''}">${dotsHtml}</div>
        </div>
      `;
    }

    // Dies posteriors
    const totalRendered = startDayCol + lastDateOfMonth;
    const remainingCols = (7 - (totalRendered % 7)) % 7;
    for (let nextDay = 1; nextDay <= remainingCols; nextDay++) {
      const nextDate = new Date(year, month + 1, nextDay);
      const nextDateStr = this.formatDateIso(nextDate);
      daysHtml += `
        <div class="calendar-day other-month" onclick="CalendarModule.selectDate('${nextDateStr}')">
          <span class="day-number">${nextDay}</span>
          <div class="cal-dots-row"></div>
        </div>
      `;
    }

    const gridEl = document.getElementById('calendar-days-grid');
    if (gridEl) {
      gridEl.innerHTML = daysHtml;
    }

    // Renderitzar el detall de les 6 habitacions
    const detailEl = document.getElementById('calendar-day-detail');
    if (detailEl) {
      detailEl.innerHTML = this.renderSelectedDayDetail(this.selectedDate, bookings, todayStr);
    }
  },

  renderSelectedDayDetail(dateStr, bookings, todayStr) {
    const isToday = dateStr === todayStr;
    const longDateText = this.formatDateLongReadable(dateStr);
    const daySummary = this.getDaySummary(dateStr, bookings);

    // Agrupades per plantes
    const floors = [
      { floor: 1, title: '1a Planta', rooms: this.ROOMS.filter(r => r.floor === 1) },
      { floor: 2, title: '2a Planta', rooms: this.ROOMS.filter(r => r.floor === 2) },
      { floor: 3, title: '3a Planta', rooms: this.ROOMS.filter(r => r.floor === 3) }
    ];

    let floorsHtml = '';

    floors.forEach(fl => {
      let roomsCardsHtml = '';

      fl.rooms.forEach(room => {
        const status = this.getRoomStatusForDate(room.id, dateStr, bookings);

        if (status.isOccupied) {
          const b = status.booking;
          const guestName = b.guestName || 'Hoste';
          const guestPhone = b.guestPhone || '';
          const checkIn = b.checkIn || '';
          const checkOut = b.checkOut || '';
          const price = b.price ? `${b.price} €` : '';

          let badgesHtml = '';
          if (status.isCheckIn) {
            badgesHtml += `<span class="action-tag in">📥 Arribada (Check-in) avui</span>`;
          }
          if (status.checkOutBooking && status.checkOutBooking.id !== b.id) {
            badgesHtml += `<span class="action-tag out">📤 Sortida prèvia: ${status.checkOutBooking.guestName || 'Hoste'}</span>`;
          }

          // Distinció visual de font de reserva: Airbnb, Booking.com o Directe
          let sourceBadge = '';
          const bSource = (b.source || '').toLowerCase();
          const bGuest = (b.guestName || '').toLowerCase();
          const bNotes = (b.notes || '').toLowerCase();
          if (bSource === 'airbnb' || bGuest.includes('airbnb') || bNotes.includes('airbnb')) {
            sourceBadge = `<span class="badge-source airbnb" style="background: #FFE4E6; color: #E11D48; font-weight: 700; font-size: 11px; padding: 2px 7px; border-radius: 4px; border: 1px solid #FECDD3;" title="Reserva procedent d'Airbnb">🔴 Airbnb</span>`;
          } else if (bSource === 'booking' || bGuest.includes('booking') || bNotes.includes('booking')) {
            sourceBadge = `<span class="badge-source booking" style="background: #DBEAFE; color: #1D4ED8; font-weight: 700; font-size: 11px; padding: 2px 7px; border-radius: 4px; border: 1px solid #BFDBFE;" title="Reserva procedent de Booking.com">🔵 Booking.com</span>`;
          } else {
            sourceBadge = `<span class="badge-source direct" style="background: #F1F5F9; color: #475569; font-weight: 600; font-size: 11px; padding: 2px 7px; border-radius: 4px;" title="Reserva directa del hostal">🏢 Directa</span>`;
          }

          roomsCardsHtml += `
            <div class="room-status-card occupied">
              <div class="room-card-top">
                <div class="room-card-title">
                  <span class="room-num-badge">${room.id}</span>
                  ${sourceBadge}
                  <span class="badge-regim ${b.mealPlan === 'AD' ? 'ad' : 'ne'}" title="${b.mealPlan === 'AD' ? 'AD - Allotjament i Desdejuni' : 'NE - Sense esmorzar'}">${b.mealPlan === 'AD' ? 'AD' : 'NE'}</span>
                  <span class="room-name-text">${room.name}</span>
                </div>
                <span class="status-tag occupied">OCUPADA</span>
              </div>

              <div class="room-card-body">
                <div class="guest-name">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--text-muted); display: inline-block; vertical-align: middle; margin-right: 4px;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                  ${guestName}
                </div>
                <div class="booking-dates">
                  📅 Estada: <strong>${checkIn}</strong> al <strong>${checkOut}</strong>
                  ${b.guestsCount ? ` &bull; 👥 <strong>${b.guestsCount} pers.</strong>` : ''}
                </div>
                <div style="font-size: 12px; color: #4B5563; margin-top: 2px;">
                  🍽️ Règim: <strong>${b.mealPlan === 'AD' ? 'AD (Allotjament i Desdejuni)' : 'NE (Sense esmorzar)'}</strong>
                  ${b.totalPrice ? ` &bull; 💶 Total: <strong>${parseFloat(b.totalPrice).toFixed(2)} €</strong>` : (price ? ` &bull; 💶 <strong>${price}</strong>` : '')}
                </div>
                ${guestPhone ? `
                  <div class="guest-contact">
                    📞 Telèfon: <a href="tel:${guestPhone}" style="color: var(--text-main); font-weight: 500; text-decoration: underline;">${guestPhone}</a>
                  </div>
                ` : ''}
                ${(b.guestEmail || b.email) ? `
                  <div class="guest-contact">
                    ✉️ Mail: <a href="mailto:${b.guestEmail || b.email}" style="color: var(--text-main); text-decoration: underline;">${b.guestEmail || b.email}</a>
                  </div>
                ` : ''}
                ${b.dni ? `
                  <div class="guest-contact">
                    🪪 DNI/Passaport: <strong>${b.dni}</strong>
                  </div>
                ` : ''}
                ${b.address ? `
                  <div class="guest-contact">
                    📍 Adreça: <span>${b.address}</span>
                  </div>
                ` : ''}
                ${b.notes ? `
                  <div class="guest-notes" style="font-style: italic; color: #4B5563; font-size: 12px; margin-top: 4px;">
                    📝 ${b.notes}
                  </div>
                ` : ''}
                <button type="button" class="btn btn-mail-confirm" id="cal-btn-copy-mail-${b.id}" onclick="CalendarModule.openBookingInMails('${b.id}')" style="margin-top: 8px;">📧 Preparar Mail</button>
              </div>

              <div class="room-card-footer">
                ${badgesHtml || '<span></span>'}
                <button type="button" class="btn-room-action btn-codes-quick" onclick="CalendarModule.openCodesFromBooking('${b.id}')">🔑 Codis</button>
                <button type="button" class="btn-room-action" onclick="CalendarModule.openEditBooking('${b.id}')">
                  Veure / Modificar
                </button>
              </div>
            </div>
          `;
        } else {
          // LLIURE
          let outBadge = '';
          if (status.isCheckOut && status.checkOutBooking) {
            outBadge = `
              <span class="action-tag out">📤 Sortida (Check-out) avui: ${status.checkOutBooking.guestName || 'Hoste'}</span>
            `;
          }

          roomsCardsHtml += `
            <div class="room-status-card free">
              <div class="room-card-top">
                <div class="room-card-title">
                  <span class="room-num-badge free">${room.id}</span>
                  <span class="room-name-text">${room.name}</span>
                </div>
                <span class="status-tag free">LLIURE</span>
              </div>

              <div class="room-card-body">
                <div class="free-message">
                  ✓ Disponible per allotjar
                </div>
              </div>

              <div class="room-card-footer">
                ${outBadge || '<span></span>'}
                <button type="button" class="btn-room-action new" onclick="CalendarModule.openNewBooking('${room.id}', '${dateStr}')">
                  + Nova Reserva
                </button>
              </div>
            </div>
          `;
        }
      });

      floorsHtml += `
        <div class="floor-section">
          <div class="floor-header">${fl.title}</div>
          <div class="floor-rooms-grid">
            ${roomsCardsHtml}
          </div>
        </div>
      `;
    });

    // Llista de moviments
    let movementsHtml = '';
    if (daySummary.movementItems.length > 0) {
      const itemsList = daySummary.movementItems.map(item => `
        <div class="movement-item ${item.type}">
          <strong>${item.type === 'in' ? '📥 Arribada (Check-in)' : '📤 Sortida (Check-out)'}</strong>:
          ${item.room} — <strong>${item.guestName}</strong>
          ${item.phone ? `<span class="movement-phone">(${item.phone})</span>` : ''}
        </div>
      `).join('');

      movementsHtml = `
        <div class="calendar-movements-box" id="calendar-movements-box">
          <div class="movements-title" style="display: flex; justify-content: space-between; align-items: center;">
            <span>Moviments previstos pel dia</span>
            ${daySummary.occupiedCount === 6 ? `<span class="day-occupancy-pill full-red" style="font-size: 11px; padding: 2px 8px; border-radius: 12px;">Ple</span>` : ''}
          </div>
          <div class="movements-list">
            ${itemsList}
          </div>
        </div>
      `;
    } else if (daySummary.occupiedCount === 6) {
      movementsHtml = `
        <div class="calendar-movements-box" id="calendar-movements-box">
          <div class="movements-title" style="display: flex; justify-content: space-between; align-items: center;">
            <span>Estat del dia</span>
            <span class="day-occupancy-pill full-red" style="font-size: 11px; padding: 2px 8px; border-radius: 12px;">Ple</span>
          </div>
          <div style="font-size: 13px; color: #DC2626; font-weight: 600; padding: 4px 0;">
            Hostal al 100% d'ocupació (6 de 6 habitacions ocupades).
          </div>
        </div>
      `;
    }

    return `
      <div class="calendar-detail-header">
        <div>
          <div class="detail-date-title">
            <span>${longDateText}</span>
            ${isToday ? '<span class="badge-avui">Avui</span>' : ''}
          </div>
          <div class="detail-summary-line">
            ${daySummary.occupiedCount === 6 ? `
              <span class="summary-pill ple day-occupancy-pill full-red">Hostal Ple (6 de 6)</span>
            ` : `
              <span class="summary-pill total" style="font-weight: 700; background: #F1F5F9; color: #334155;">6 Habitacions</span>
              <span class="summary-pill free">${daySummary.freeCount} Lliures de 6</span>
              <span class="summary-pill occupied">${daySummary.occupiedCount} Ocupades de 6</span>
            `}
            ${daySummary.checkInCount > 0 ? `<span class="summary-pill total" style="background: #ECFDF5; color: #059669; font-weight: 600;">${daySummary.checkInCount} check-in</span>` : ''}
            ${daySummary.checkOutCount > 0 ? `<span class="summary-pill total" style="background: #FFFBEB; color: #B45309; font-weight: 600;">${daySummary.checkOutCount} check-out</span>` : ''}
          </div>
        </div>
      </div>

      ${movementsHtml}

      <div class="calendar-floors-container">
        ${floorsHtml}
      </div>
    `;
  },

  // Mètodes de gestió de règim, persones i fórmula
  setMealPlan(plan) {
    const input = document.getElementById('cal-modal-mealplan');
    if (input) input.value = plan;
    const btnNe = document.getElementById('btn-pill-ne');
    const btnAd = document.getElementById('btn-pill-ad');
    if (btnNe) btnNe.classList.toggle('active', plan === 'NE');
    if (btnAd) btnAd.classList.toggle('active', plan === 'AD');
    this.recalculatePriceFormula();
  },

  setGuestsCount(count) {
    const input = document.getElementById('cal-modal-guests');
    if (input) input.value = count;
    const btn1 = document.getElementById('btn-pill-pers-1');
    const btn2 = document.getElementById('btn-pill-pers-2');
    if (btn1) btn1.classList.toggle('active', count === 1);
    if (btn2) btn2.classList.toggle('active', count === 2);
    this.recalculatePriceFormula();
  },

  setBedType(type, autoAssign = true) {
    const input = document.getElementById('cal-modal-bedtype');
    if (input) input.value = type || 'individual';
    const btnMat = document.getElementById('btn-bed-matrimoni');
    const btnInd = document.getElementById('btn-bed-individual');
    if (btnMat) btnMat.classList.toggle('active', type === 'matrimoni');
    if (btnInd) btnInd.classList.toggle('active', type !== 'matrimoni');

    if (autoAssign && type === 'matrimoni') {
      this.autoAssignMatrimoniRoom();
    }
  },

  autoAssignMatrimoniRoom() {
    const checkIn = document.getElementById('cal-modal-checkin') ? document.getElementById('cal-modal-checkin').value : '';
    const checkOut = document.getElementById('cal-modal-checkout') ? document.getElementById('cal-modal-checkout').value : '';
    const roomSelect = document.getElementById('cal-modal-room');
    if (roomSelect) {
      if (this.isRoomFree('302', checkIn, checkOut, this.currentEditBookingId)) {
        roomSelect.value = '302';
      } else if (this.isRoomFree('101', checkIn, checkOut, this.currentEditBookingId)) {
        roomSelect.value = '101';
      }
    }
  },

  onModalDatesChange() {
    const bedTypeEl = document.getElementById('cal-modal-bedtype');
    const bedType = bedTypeEl ? bedTypeEl.value : 'individual';
    if (bedType === 'matrimoni') {
      this.autoAssignMatrimoniRoom();
    }
    this.recalculatePriceFormula();
  },

  isRoomFree(roomId, checkIn, checkOut, excludeBookingId = null) {
    if (!checkIn || !checkOut) return true;
    const bookings = (window.Store && Store.get('bookings')) || [];
    return !bookings.some(b => {
      const st = (b.status || '').toLowerCase();
      if (st === 'cancelada' || st === 'cancel·lada') return false;
      if (excludeBookingId && b.id === excludeBookingId) return false;
      if (!this.matchesRoom(b, roomId)) return false;
      return (b.checkIn < checkOut && b.checkOut > checkIn);
    });
  },

  isRoomAvailable(roomId, checkIn, checkOut, excludeBookingId = null) {
    return this.isRoomFree(roomId, checkIn, checkOut, excludeBookingId);
  },

  recalculatePriceFormula() {
    const settings = (window.Store && Store.get('settings')) || {};
    const defaultRoomPrice = parseFloat(settings.defaultRoomPrice) || 89;
    const breakfastPricePerPerson = parseFloat(settings.defaultBreakfastPrice) || 8;
    const touristTaxRate = parseFloat(settings.touristTax !== undefined ? settings.touristTax : settings.touristTaxRate) || 0.99;

    const checkInStr = document.getElementById('cal-modal-checkin') ? document.getElementById('cal-modal-checkin').value : '';
    const checkOutStr = document.getElementById('cal-modal-checkout') ? document.getElementById('cal-modal-checkout').value : '';
    const priceInputEl = document.getElementById('cal-modal-price');
    const roomPriceInput = priceInputEl ? parseFloat(priceInputEl.value) : NaN;
    const roomPricePerNight = isNaN(roomPriceInput) ? defaultRoomPrice : roomPriceInput;

    const mealPlanEl = document.getElementById('cal-modal-mealplan');
    const mealPlan = mealPlanEl ? mealPlanEl.value : 'NE';
    const guestsEl = document.getElementById('cal-modal-guests');
    const guestsCount = guestsEl ? (parseInt(guestsEl.value, 10) || 2) : 2;

    let numNights = 1;
    if (checkInStr && checkOutStr) {
      const dIn = this.parseDate(checkInStr);
      const dOut = this.parseDate(checkOutStr);
      const diffTime = dOut.getTime() - dIn.getTime();
      if (diffTime > 0) {
        numNights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
      }
    }

    const roomTotal = roomPricePerNight * numNights;
    const taxTotal = parseFloat((guestsCount * touristTaxRate * numNights).toFixed(2));
    const breakfastTotal = (mealPlan === 'AD') ? parseFloat((guestsCount * breakfastPricePerPerson * numNights).toFixed(2)) : 0;
    const finalTotal = parseFloat((roomTotal + taxTotal + breakfastTotal).toFixed(2));

    this.currentCalculatedTotal = finalTotal;

    const formulaEl = document.getElementById('cal-modal-formula-box');
    if (formulaEl) {
      const taxLabel = `${taxTotal.toFixed(2)}€`;
      const breakfastLabel = (mealPlan === 'AD') ? ` + Esmorzar (${breakfastTotal.toFixed(2)}€)` : '';

      formulaEl.innerHTML = `
        <div class="formula-title">Càlcul visual en temps real:</div>
        <div class="formula-detail" style="font-size: 13.5px; line-height: 1.6; margin-top: 4px;">
          <span>${roomTotal.toFixed(2)}€ habitació</span>
          <span>+</span>
          <span>Taxa turística (${taxLabel})</span>
          ${mealPlan === 'AD' ? `
            <span>+</span>
            <span style="color: #B45309; font-weight: 600;">Esmorzar AD (${breakfastTotal.toFixed(2)}€)</span>
          ` : ''}
          <span>=</span>
          <span style="font-weight: 700; color: #0F172A;">Preu Total: <strong>${finalTotal.toFixed(2)}€</strong></span>
        </div>
        <div class="formula-total-highlight">
          <span>${roomTotal.toFixed(2)}€ + ${taxLabel}${breakfastLabel} =</span>
          <span class="formula-total-amount">${finalTotal.toFixed(2)} €</span>
        </div>
      `;
    }
  },

  // Modal de creació / edició
  openNewBooking(roomId, dateStr) {
    this.currentEditBookingId = null;
    const modal = document.getElementById('calendar-booking-modal');
    if (!modal) return;

    const settings = (window.Store && Store.get('settings')) || {};
    const defaultPrice = settings.defaultRoomPrice || 89;

    document.getElementById('cal-modal-title').textContent = 'Nova Reserva';
    document.getElementById('cal-modal-id').value = '';
    document.getElementById('cal-modal-room').value = roomId || '101';
    document.getElementById('cal-modal-guest').value = '';
    document.getElementById('cal-modal-phone').value = '';
    if (document.getElementById('cal-modal-dni')) document.getElementById('cal-modal-dni').value = '';
    if (document.getElementById('cal-modal-email')) document.getElementById('cal-modal-email').value = '';
    if (document.getElementById('cal-modal-address')) document.getElementById('cal-modal-address').value = '';
    
    // CheckIn seleccionat, CheckOut per defecte l'endemà
    const inDate = dateStr || this.selectedDate || this.formatDateIso(new Date());
    const nextDate = this.parseDate(inDate);
    nextDate.setDate(nextDate.getDate() + 1);
    
    document.getElementById('cal-modal-checkin').value = inDate;
    document.getElementById('cal-modal-checkout').value = this.formatDateIso(nextDate);
    document.getElementById('cal-modal-price').value = defaultPrice;
    document.getElementById('cal-modal-notes').value = '';

    // Defaults: SEMPRE 'NE', 2 persones per defecte
    this.setMealPlan('NE');
    this.setGuestsCount(2);
    this.setBedType('individual', false);

    const delBtn = document.getElementById('cal-modal-delete-btn');
    if (delBtn) delBtn.style.display = 'none';

    modal.style.display = 'flex';
    this.recalculatePriceFormula();
  },

  openEditBooking(bookingId) {
    const bookings = (window.Store && Store.get('bookings')) || [];
    const b = bookings.find(item => item.id === bookingId);
    if (!b) return;

    this.currentEditBookingId = bookingId;
    const modal = document.getElementById('calendar-booking-modal');
    if (!modal) return;

    document.getElementById('cal-modal-title').textContent = `Modificar Reserva - ${b.guestName || 'Hoste'}`;
    document.getElementById('cal-modal-id').value = b.id;

    // Normalitzar id habitació
    let matchedRoomId = '101';
    for (const r of this.ROOMS) {
      if (this.matchesRoom(b, r.id)) {
        matchedRoomId = r.id;
        break;
      }
    }
    document.getElementById('cal-modal-room').value = matchedRoomId;
    document.getElementById('cal-modal-guest').value = b.guestName || '';
    document.getElementById('cal-modal-phone').value = b.guestPhone || b.phone || '';
    if (document.getElementById('cal-modal-dni')) document.getElementById('cal-modal-dni').value = b.dni || b.guestDni || '';
    let guestEmail = b.guestEmail || b.email || '';
    if (!guestEmail && (b.notes || b.description || b.summary)) {
      const match = `${b.notes || ''} ${b.description || ''} ${b.summary || ''}`.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      if (match) guestEmail = match[0].trim();
    }
    if (document.getElementById('cal-modal-email')) document.getElementById('cal-modal-email').value = guestEmail;
    if (document.getElementById('cal-modal-address')) document.getElementById('cal-modal-address').value = b.guestAddress || b.address || '';
    document.getElementById('cal-modal-checkin').value = b.checkIn || '';
    document.getElementById('cal-modal-checkout').value = b.checkOut || '';
    document.getElementById('cal-modal-price').value = b.price || 89;
    document.getElementById('cal-modal-notes').value = b.notes || '';

    // Règim i persones
    this.setMealPlan(b.mealPlan || 'NE');
    this.setGuestsCount(b.guestsCount || 2);
    this.setBedType(b.bedType || 'individual', false);

    const delBtn = document.getElementById('cal-modal-delete-btn');
    if (delBtn) delBtn.style.display = 'inline-block';

    modal.style.display = 'flex';
    this.recalculatePriceFormula();
  },

  closeModal() {
    const modal = document.getElementById('calendar-booking-modal');
    if (modal) modal.style.display = 'none';
    this.currentEditBookingId = null;
  },

  saveModalBooking(e) {
    if (e && e.preventDefault) e.preventDefault();

    let savedBooking = null;

    const id = document.getElementById('cal-modal-id').value;
    const roomId = document.getElementById('cal-modal-room').value;
    const guestName = document.getElementById('cal-modal-guest').value.trim();
    const guestPhone = document.getElementById('cal-modal-phone').value.trim();
    const dni = document.getElementById('cal-modal-dni') ? document.getElementById('cal-modal-dni').value.trim() : '';
    const email = document.getElementById('cal-modal-email') ? document.getElementById('cal-modal-email').value.trim() : '';
    const address = document.getElementById('cal-modal-address') ? document.getElementById('cal-modal-address').value.trim() : '';
    const checkIn = document.getElementById('cal-modal-checkin').value;
    const checkOut = document.getElementById('cal-modal-checkout').value;
    const price = parseFloat(document.getElementById('cal-modal-price').value) || 89;
    const notes = document.getElementById('cal-modal-notes').value.trim();

    const mealPlanEl = document.getElementById('cal-modal-mealplan');
    const mealPlan = mealPlanEl ? mealPlanEl.value : 'NE';
    const guestsEl = document.getElementById('cal-modal-guests');
    const guestsCount = guestsEl ? (parseInt(guestsEl.value, 10) || 2) : 2;
    const bedTypeEl = document.getElementById('cal-modal-bedtype');
    const bedType = bedTypeEl ? bedTypeEl.value : 'individual';

    if (!guestName || !checkIn || !checkOut) {
      alert('Si us plau, omple el nom de l\'hoste i les dates d\'entrada i sortida.');
      return;
    }

    if (checkOut <= checkIn) {
      alert('La data de sortida ha de ser posterior a la data d\'entrada.');
      return;
    }

    const totalPrice = this.currentCalculatedTotal || price;
    const bookings = (window.Store && Store.get('bookings')) || [];

    if (id) {
      // Modificar existent
      const idx = bookings.findIndex(b => b.id === id);
      if (idx !== -1) {
        bookings[idx] = {
          ...bookings[idx],
          room: roomId,
          guestName,
          guestPhone,
          phone: guestPhone,
          dni,
          guestDni: dni,
          email,
          guestEmail: email,
          address,
          guestAddress: address,
          checkIn,
          checkOut,
          price: totalPrice,
          totalPrice,
          roomPrice: price,
          mealPlan,
          guestsCount,
          bedType,
          notes,
          status: 'confirmada'
        };
        savedBooking = bookings[idx];
      }
    } else {
      // Nova reserva
      const newBooking = {
        id: 'res-' + Date.now(),
        room: roomId,
        guestName,
        guestPhone,
        phone: guestPhone,
        dni,
        guestDni: dni,
        email,
        guestEmail: email,
        address,
        guestAddress: address,
        checkIn,
        checkOut,
        price: totalPrice,
        totalPrice,
        roomPrice: price,
        mealPlan,
        guestsCount,
        bedType,
        notes,
        status: 'confirmada',
        createdAt: new Date().toISOString()
      };
      bookings.push(newBooking);
      savedBooking = newBooking;
    }

    if (window.Store) {
      Store.set('bookings', bookings);
    }

    if (window.CloudSync && savedBooking) {
      CloudSync.pushBooking(savedBooking).catch(err => console.warn('Error sincronitzant reserva amb el núvol:', err));
    }

    this.closeModal();
    this.render();
  },

  deleteCurrentBooking() {
    if (!this.currentEditBookingId) return;

    if (!confirm('Segur que vols eliminar aquesta reserva?')) {
      return;
    }

    const bookingToDeleteId = this.currentEditBookingId;
    let bookings = (window.Store && Store.get('bookings')) || [];
    bookings = bookings.filter(b => b.id !== bookingToDeleteId);

    if (window.Store) {
      Store.set('bookings', bookings);
    }

    if (window.CloudSync && bookingToDeleteId) {
      CloudSync.removeBooking(bookingToDeleteId).catch(err => console.warn('Error eliminant reserva del núvol:', err));
    }

    this.closeModal();
    this.render();
  },

  submitModalForm() {
    this.saveModalBooking();
  },

  copyConfirmationMail(bookingId) {
    let bookingData = null;
    let targetBtn = null;

    if (bookingId) {
      const bookings = (window.Store && Store.get('bookings')) || [];
      bookingData = bookings.find(item => item.id === bookingId);
      targetBtn = document.getElementById(`cal-btn-copy-mail-${bookingId}`) || (window.event && window.event.currentTarget);
    } else {
      targetBtn = document.getElementById('cal-btn-copy-mail');
      const guestName = (document.getElementById('cal-modal-guest') || {}).value || '';
      const room = (document.getElementById('cal-modal-room') || {}).value || '101';
      const checkIn = (document.getElementById('cal-modal-checkin') || {}).value || '';
      const checkOut = (document.getElementById('cal-modal-checkout') || {}).value || '';
      const mealPlan = (document.getElementById('cal-modal-mealplan') || {}).value || 'NE';
      const guestsCount = parseInt((document.getElementById('cal-modal-guests') || {}).value, 10) || 2;
      const dni = (document.getElementById('cal-modal-dni') || {}).value || '';
      const phone = (document.getElementById('cal-modal-phone') || {}).value || '';
      const email = (document.getElementById('cal-modal-email') || {}).value || '';
      const address = (document.getElementById('cal-modal-address') || {}).value || '';
      const notes = (document.getElementById('cal-modal-notes') || {}).value || '';
      const totalPrice = this.currentCalculatedTotal || parseFloat((document.getElementById('cal-modal-price') || {}).value) || 89;

      bookingData = {
        guestName: guestName.trim() || 'Hoste',
        room,
        checkIn,
        checkOut,
        mealPlan,
        guestsCount,
        dni: dni.trim(),
        phone: phone.trim(),
        guestPhone: phone.trim(),
        email: email.trim(),
        guestEmail: email.trim(),
        address: address.trim(),
        notes: notes.trim(),
        totalPrice
      };
    }

    if (!bookingData) return;

    const guest = bookingData.guestName || 'Hoste';
    const room = bookingData.room || '101';
    const checkIn = bookingData.checkIn || '';
    const checkOut = bookingData.checkOut || '';
    const guests = bookingData.guestsCount || 2;
    const mealPlanText = bookingData.mealPlan === 'AD' ? 'AD (Allotjament i Desdejuni / Amb esmorzar)' : 'NE (Sense esmorzar)';
    const total = bookingData.totalPrice ? `${parseFloat(bookingData.totalPrice).toFixed(2)} €` : (bookingData.price ? `${bookingData.price} €` : '');
    const dni = bookingData.dni || bookingData.guestDni || '';
    const phone = bookingData.guestPhone || bookingData.phone || '';
    const email = bookingData.guestEmail || bookingData.email || '';
    const address = bookingData.guestAddress || bookingData.address || '';

    const text = `CONFIRMACIÓ DE RESERVA — HOSTAL SOMNIS

Benvolgut/da ${guest},

Us confirmem la vostra reserva a Hostal Somnis (Súria) amb els següents detalls:

• Hoste: ${guest}
${dni ? `• DNI / Passaport: ${dni}\n` : ''}${phone ? `• Telèfon: ${phone}\n` : ''}${email ? `• Correu electrònic: ${email}\n` : ''}${address ? `• Adreça: ${address}\n` : ''}• Habitació: Habitació ${room}
• Data d'arribada (Check-in): ${checkIn} (a partir de les 13:00h)
• Data de sortida (Check-out): ${checkOut} (fins a les 11:30h)
• Nombre de persones: ${guests} ${guests === 1 ? 'persona' : 'persones'}
• Règim: ${mealPlanText}
• Preu Total Estada: ${total} (taxa turística de 0,99€ per persona i nit inclosa)

El dia d'arribada disposareu de les indicacions i codis d'accés autònom per entrar còmodament i sense presses a l'hora que us convingui. Per a qualsevol consulta podeu contactar amb nosaltres directament.

Moltes gràcies per la vostra confiança!

Cordialment,
Hostal Somnis
C. Diputació, 29 — 08260 Súria (Barcelona)
Tel. 659 900 549
www.hostalsomnis.com`;

    const handleSuccess = () => {
      if (targetBtn) {
        const origHtml = targetBtn.innerHTML;
        const origColor = targetBtn.style.color;
        const origBg = targetBtn.style.background;
        const origBorder = targetBtn.style.borderColor;

        targetBtn.innerHTML = '✓ Mail copiat al porta-retalls!';
        targetBtn.style.color = '#059669';
        targetBtn.style.background = '#ECFDF5';
        targetBtn.style.borderColor = '#10B981';

        setTimeout(() => {
          targetBtn.innerHTML = origHtml;
          targetBtn.style.color = origColor;
          targetBtn.style.background = origBg;
          targetBtn.style.borderColor = origBorder;
        }, 3000);
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(handleSuccess).catch(err => {
        console.warn('Fallback porta-retalls:', err);
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch(e){}
        document.body.removeChild(ta);
        handleSuccess();
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch(e){}
      document.body.removeChild(ta);
      handleSuccess();
    }
  },

  copyModalConfirmationMail(btnEl) {
    this.openBookingInMails();
  },

  openBookingInMails(bookingId) {
    let bookingData = null;
    const targetId = bookingId || this.currentEditBookingId;

    if (targetId) {
      const bookings = (window.Store && Store.get('bookings')) || [];
      const found = bookings.find(item => item.id === targetId);
      if (found) {
        bookingData = { ...found };
      }
    }

    if (!bookingData) {
      const guestName = (document.getElementById('cal-modal-guest') || {}).value || '';
      const room = (document.getElementById('cal-modal-room') || {}).value || '101';
      const checkIn = (document.getElementById('cal-modal-checkin') || {}).value || '';
      const checkOut = (document.getElementById('cal-modal-checkout') || {}).value || '';
      const mealPlan = (document.getElementById('cal-modal-mealplan') || {}).value || 'NE';
      const guestsCount = parseInt((document.getElementById('cal-modal-guests') || {}).value, 10) || 2;
      const dni = (document.getElementById('cal-modal-dni') || {}).value || '';
      const phone = (document.getElementById('cal-modal-phone') || {}).value || '';
      const email = (document.getElementById('cal-modal-email') || {}).value || '';
      const address = (document.getElementById('cal-modal-address') || {}).value || '';
      const notes = (document.getElementById('cal-modal-notes') || {}).value || '';
      const price = parseFloat((document.getElementById('cal-modal-price') || {}).value) || 89;
      const totalPrice = this.currentCalculatedTotal || price;

      bookingData = {
        guestName: guestName.trim() || 'Hoste',
        room,
        checkIn,
        checkOut,
        mealPlan,
        guestsCount,
        dni: dni.trim(),
        phone: phone.trim(),
        guestPhone: phone.trim(),
        email: email.trim(),
        guestEmail: email.trim(),
        address: address.trim(),
        notes: notes.trim(),
        price,
        totalPrice
      };
    }

    if (!bookingData) return;

    // Tanca modal si estava obert
    this.closeModal();

    // Envia les dades a MailsModule
    if (window.MailsModule && typeof MailsModule.prepareBookingEmail === 'function') {
      MailsModule.prepareBookingEmail(bookingData);
    }

    // Canvia a la pestanya Mails
    if (window.App && typeof App.switchView === 'function') {
      App.switchView('mails');
    }
  },

  openCodesFromBooking(bookingId) {
    let bookingData = null;
    const targetId = bookingId || this.currentEditBookingId;

    if (targetId) {
      const bookings = (window.Store && Store.get('bookings')) || [];
      const found = bookings.find(item => item.id === targetId);
      if (found) {
        bookingData = { ...found };
      }
    }

    if (!bookingData) {
      const roomEl = document.getElementById('cal-modal-room');
      const mealPlanEl = document.getElementById('cal-modal-mealplan');
      const guestEl = document.getElementById('cal-modal-guest');
      bookingData = {
        room: roomEl ? roomEl.value : '101',
        mealPlan: mealPlanEl ? mealPlanEl.value : 'NE',
        guestName: guestEl ? guestEl.value : 'Hoste'
      };
    } else {
      const roomEl = document.getElementById('cal-modal-room');
      const mealPlanEl = document.getElementById('cal-modal-mealplan');
      const guestEl = document.getElementById('cal-modal-guest');
      if (roomEl && roomEl.value && !bookingId) bookingData.room = roomEl.value;
      if (mealPlanEl && mealPlanEl.value && !bookingId) bookingData.mealPlan = mealPlanEl.value;
      if (guestEl && guestEl.value && !bookingId) bookingData.guestName = guestEl.value;
    }

    this.currentQuickCodeBooking = bookingData;

    // Tanca el modal de reserva si estava obert
    this.closeModal();

    // Obre el modal dedicat de codis
    const codesModal = document.getElementById('calendar-codes-modal');
    if (codesModal) {
      codesModal.style.display = 'flex';
    }

    const roomClean = String(bookingData.room || '101').replace(/\D/g, '') || '101';
    const guestName = (bookingData.guestName || 'Hoste').trim();
    const subtitleEl = document.getElementById('cal-codes-modal-subtitle');
    if (subtitleEl) {
      subtitleEl.textContent = `Habitació ${roomClean} - ${guestName}`;
    }

    // Selecciona idioma actiu i actualitza el text
    this.setQuickCodeLang(this.currentQuickCodeLang || 'ca');
  },

  closeCodesModal() {
    const codesModal = document.getElementById('calendar-codes-modal');
    if (codesModal) {
      codesModal.style.display = 'none';
    }
  },

  setQuickCodeLang(lang) {
    this.currentQuickCodeLang = lang || 'ca';
    ['ca', 'es', 'en', 'fr'].forEach(l => {
      const btn = document.getElementById(`btn-quick-lang-${l}`);
      if (btn) {
        btn.classList.toggle('active', l === this.currentQuickCodeLang);
      }
    });
    this.updateQuickCodesText();
  },

  updateQuickCodesText() {
    const lang = this.currentQuickCodeLang || 'ca';

    const portaInput = document.getElementById('quick-code-porta');
    const porta = (portaInput && portaInput.value.trim()) || '152030';

    const caixaNumSelect = document.getElementById('quick-code-caixa-num');
    const caixaNum = (caixaNumSelect && caixaNumSelect.value) || '1';

    const caixaPinInput = document.getElementById('quick-code-caixa-pin');
    const caixaCodi = (caixaPinInput && caixaPinInput.value.trim()) || '1479';

    const b = this.currentQuickCodeBooking || {};
    let roomNum = String(b.room || '101').replace(/\D/g, '') || '101';
    const planta = roomNum.charAt(0) || '1';

    const floors = {
      ca: { '1': '1a planta', '2': '2a planta', '3': '3a planta' },
      es: { '1': '1a planta', '2': '2a planta', '3': '3a planta' },
      en: { '1': '1st floor', '2': '2nd floor', '3': '3rd floor' },
      fr: { '1': 'Etage 1', '2': 'Etage 2', '3': 'Etage 3' }
    };
    const floorLabel = (floors[lang] && floors[lang][planta]) || `${planta}a planta`;

    let roomsText = '';
    if (lang === 'ca') {
      roomsText = `HABITACIÓ ${roomNum}  (${floorLabel})`;
    } else if (lang === 'es') {
      roomsText = `Habitación ${roomNum}  (${floorLabel})`;
    } else if (lang === 'en') {
      roomsText = `Room: ${roomNum}  (${floorLabel})`;
    } else if (lang === 'fr') {
      roomsText = `Chambre : ${roomNum}  (${floorLabel})`;
    }

    const cleaningTexts = {
      ca: '\n\nIMPORTANT: Si cal que netegin l\'habitació, penjar el cartell verd.',
      es: '\n\nIMPORTANTE: Si desean la limpieza de la habitación, colgar el cartel verde.',
      en: '\n\nIf you would like your room to be cleaned, please hang the green sign.',
      fr: '\n\nIMPORTANT : Si vous souhaitez que la chambre soit nettoyée, veuillez accrocher l\'écriteau vert.'
    };
    const cleaningText = cleaningTexts[lang] || cleaningTexts['ca'];

    // Esmorzar
    let breakfastText = '';
    const mealPlan = b.mealPlan || 'NE';
    const settings = (window.Store && Store.get('settings')) || {};
    const bfPrice = settings.defaultBreakfastPrice || '8';

    if (mealPlan === 'AD') {
      const bfReminders = {
        ca: `\n\nL'esmorzar se serveix a la planta baixa de 8:30 a 10:30 h. A quina hora us aniria bé esmorzar?`,
        es: `\n\nEl desayuno se sirve en la planta baja de 8:30 a 10:30 h. ¿A qué hora les iría bien desayunar?`,
        en: `\n\nBreakfast is served on the ground floor from 8:30 to 10:30 AM. What time would suit you best for breakfast?`,
        fr: `\n\nLe petit-déjeuner est servi au rez-de-chaussée de 8:30 à 10:30. À quelle heure souhaiteriez-vous prendre le petit-déjeuner ?`
      };
      breakfastText = bfReminders[lang] || bfReminders['ca'];
    } else {
      const bfOffers = {
        ca: `\n\nOferim servei d'esmorzar (de 8:30 a 10:30, ${bfPrice} € per persona).\nSi us ve de gust esmorzar, us agrairem que ens ho feu saber avui abans de les 19 h.`,
        es: `\n\nDisponemos de servicio de desayuno (de 8:30 a 10:30, ${bfPrice} € por persona).\nSi les apetece, pueden confirmárnoslo hoy antes de las 19h.`,
        en: `\n\nWe offer a delicious breakfast service (from 8:30 to 10:30, €${bfPrice} per person).\nIf you would like to have breakfast with us, please let us know today before 7:00 PM.`,
        fr: `\n\nNous proposons un service de petit-déjeuner (de 8:30 à 10:30, ${bfPrice} € par personne).\nSi vous souhaitez prendre le petit-déjeuner avec nous, merci de nous le faire savoir aujourd'hui avant 19 h.`
      };
      breakfastText = bfOffers[lang] || bfOffers['ca'];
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

    const previewEl = document.getElementById('quick-code-preview');
    if (previewEl) {
      previewEl.textContent = text;
    }
    this.currentQuickCodesText = text;
  },

  copyQuickCodes(btnEl) {
    const text = this.currentQuickCodesText || (document.getElementById('quick-code-preview') ? document.getElementById('quick-code-preview').textContent : '');
    if (!text) return;

    const targetBtn = btnEl || document.getElementById('btn-copy-quick-codes');

    const handleSuccess = () => {
      if (targetBtn) {
        const origHtml = targetBtn.innerHTML;
        const origBg = targetBtn.style.background;
        const origBorder = targetBtn.style.borderColor;

        targetBtn.innerHTML = '✓ Copiat al porta-retalls!';
        targetBtn.style.background = '#047857';
        targetBtn.style.borderColor = '#047857';

        setTimeout(() => {
          targetBtn.innerHTML = origHtml;
          targetBtn.style.background = origBg;
          targetBtn.style.borderColor = origBorder;
        }, 3000);
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(handleSuccess).catch(err => {
        console.warn('Fallback porta-retalls:', err);
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch(e){}
        document.body.removeChild(ta);
        handleSuccess();
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch(e){}
      document.body.removeChild(ta);
      handleSuccess();
    }
  },

  goToCodesFromModal() {
    this.openCodesFromBooking();
  },

  goToCodes(bookingId) {
    this.openCodesFromBooking(bookingId);
  },

  /**
   * Sincronització de calendaris OTA (Booking.com & Airbnb)
   */
  async syncOta(silent = false) {
    const btn = document.getElementById('btn-cal-ota-sync');
    const icon = document.getElementById('cal-ota-sync-icon');
    if (btn) btn.disabled = true;
    if (icon) icon.textContent = '⏳';

    const settings = (window.Store && Store.get('settings')) || {};
    const otaSync = settings.ota_sync || {};
    let localBookings = (window.Store && Store.get('bookings')) || [];

    let importedCount = 0;
    let updatedCount = 0;
    let syncError = null;

    try {
      // 1. Intentem sincronització a través del servidor Node backend si està disponible
      const res = await fetch('/api/calendar/sync-ota', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': window.CloudSync ? await CloudSync.getAccessToken() : ''
        },
        body: JSON.stringify({ ota_sync: otaSync })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.bookings) {
          Store.set('bookings', data.bookings);
          importedCount = data.importedCount || 0;
          updatedCount = data.updatedCount || 0;
          if (data.lastSync) {
            settings.ota_last_sync = data.lastSync;
            Store.set('settings', settings);
          }
          if (window.CloudSync && typeof CloudSync.syncLocalBookingsToCloud === 'function') {
            await CloudSync.syncLocalBookingsToCloud();
          }
        }
      } else {
        throw new Error(`Servidor respon HTTP ${res.status}`);
      }
    } catch (err) {
      console.warn('Backend local no accessible per a OTA sync, executant en mode client/PWA:', err.message);
      // Fallback a client side
      try {
        const clientRes = await this.syncOtaClientSide(otaSync, localBookings);
        importedCount = clientRes.importedCount;
        updatedCount = clientRes.updatedCount;
        settings.ota_last_sync = new Date().toISOString();
        Store.set('settings', settings);
        Store.set('bookings', localBookings);
        if (window.CloudSync && typeof CloudSync.syncLocalBookingsToCloud === 'function') {
          await CloudSync.syncLocalBookingsToCloud();
        }
      } catch (cErr) {
        syncError = cErr.message;
      }
    }

    if (btn) btn.disabled = false;
    if (icon) icon.textContent = '🔄';

    this.render();
    if (window.SettingsModule && typeof SettingsModule.renderOtaRooms === 'function') {
      SettingsModule.renderOtaRooms();
    }

    if (!silent) {
      if (syncError) {
        alert(`⚠️ Nota sobre la sincronització:\n${syncError}\n\nRevisa els enllaços d'iCal configurats a la secció de Configuració.`);
      } else {
        alert(`✓ Sincronització de Booking.com i Airbnb completada!\n\n• Noves reserves importades: ${importedCount}\n• Reserves actualitzades: ${updatedCount}`);
      }
    }
  },

  async syncOtaClientSide(otaSync, localBookings) {
    let importedCount = 0;
    let updatedCount = 0;
    const rooms = ['101', '102', '201', '202', '301', '302'];

    for (const roomId of rooms) {
      const roomConf = otaSync[roomId];
      if (!roomConf) continue;

      const feeds = [
        { url: roomConf.airbnbUrl, source: 'airbnb' },
        { url: roomConf.bookingUrl, source: 'booking' }
      ];

      for (const feed of feeds) {
        if (!feed.url || !feed.url.trim().startsWith('http')) continue;

        let icsText = '';
        try {
          // Intent directe
          const resp = await fetch(feed.url.trim());
          if (resp.ok) icsText = await resp.text();
        } catch(e) {
          // Intent via proxy CORS
          try {
            const proxyResp = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(feed.url.trim())}`);
            if (proxyResp.ok) icsText = await proxyResp.text();
          } catch(e2){}
        }

        if (!icsText || !icsText.includes('BEGIN:VEVENT')) continue;

        // Parseig VEVENT bàsic
        const vEventRegex = /BEGIN:VEVENT([\s\S]*?)END:VEVENT/gi;
        let match;
        while ((match = vEventRegex.exec(icsText)) !== null) {
          const block = match[1];
          const dtstartMatch = block.match(/DTSTART(?:;VALUE=DATE)?:([0-9]{8})/i);
          const dtendMatch = block.match(/DTEND(?:;VALUE=DATE)?:([0-9]{8})/i);
          const uidMatch = block.match(/UID:([^\r\n]+)/i);
          const summaryMatch = block.match(/SUMMARY:([^\r\n]+)/i);

          if (dtstartMatch && dtendMatch) {
            const s = dtstartMatch[1];
            const e = dtendMatch[1];
            const checkIn = `${s.substring(0, 4)}-${s.substring(4, 6)}-${s.substring(6, 8)}`;
            const checkOut = `${e.substring(0, 4)}-${e.substring(4, 6)}-${e.substring(6, 8)}`;
            const uid = uidMatch ? uidMatch[1].trim() : `${feed.source}-${checkIn}-${checkOut}`;
            const summary = summaryMatch ? summaryMatch[1].trim() : (feed.source === 'airbnb' ? 'Reserva Airbnb' : 'Reserva Booking.com');

            const bookingId = `ota-${feed.source}-${roomId}-${uid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
            const existingIdx = localBookings.findIndex(b => b.id === bookingId || (b.otaUid === uid && b.room === roomId));

            if (existingIdx !== -1) {
              localBookings[existingIdx].checkIn = checkIn;
              localBookings[existingIdx].checkOut = checkOut;
              updatedCount++;
            } else {
              localBookings.push({
                id: bookingId,
                room: roomId,
                guestName: feed.source === 'airbnb' ? (summary.includes('Not available') ? 'Reserva Airbnb' : summary) : 'Reserva Booking.com',
                guestPhone: '',
                guestEmail: '',
                checkIn,
                checkOut,
                price: 0,
                totalPrice: 0,
                mealPlan: 'NE',
                guestsCount: 2,
                notes: `Importat automàticament des de ${feed.source === 'airbnb' ? 'Airbnb' : 'Booking.com'}`,
                status: 'confirmada',
                source: feed.source,
                otaUid: uid,
                createdAt: new Date().toISOString()
              });
              importedCount++;
            }
          }
        }
      }
    }

    return { importedCount, updatedCount };
  }
};

window.CalendarModule = CalendarModule;
