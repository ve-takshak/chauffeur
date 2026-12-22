(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  /* Mobile menu
     ------------------------------------------------------------------ */
  const burger = $('#burger');
  const menu = $('#menu');

  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  $$('a', menu).forEach((link) => link.addEventListener('click', () => setMenu(false)));

  /* Fleet — swap the stage image when a class is selected
     ------------------------------------------------------------------ */
  const fleetImage = $('#fleet-image');
  const fleetTag = $('#fleet-tag');
  const fleetClasses = $('#fleet-classes');

  fleetClasses.addEventListener('click', (event) => {
    const vehicle = event.target.closest('.vehicle');
    if (!vehicle || vehicle.getAttribute('aria-selected') === 'true') return;

    $$('.vehicle', fleetClasses).forEach((item) => {
      item.setAttribute('aria-selected', String(item === vehicle));
    });

    const { image, name, guests } = vehicle.dataset;
    fleetImage.classList.add('is-fading');

    setTimeout(() => {
      fleetImage.src = image;
      fleetImage.alt = `${name} vehicle`;
      fleetImage.classList.remove('is-fading');
    }, 180);

    fleetTag.textContent = `${name} · up to ${guests} guests`;
  });

  /* Destinations — region tabs
     ------------------------------------------------------------------ */
  const regionTabs = $('#region-tabs');

  regionTabs.addEventListener('click', (event) => {
    const tab = event.target.closest('button');
    if (!tab) return;

    $$('button', regionTabs).forEach((button) => {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    });
  });

  /* Booking widget
     ------------------------------------------------------------------ */
  const booking = $('#booking');
  const pickup = $('#pickup');
  const dropoff = $('#dropoff');
  const dateInput = $('#date');
  const quote = $('#quote');

  // "From" pricing: each class is a multiple of the Business Class fare.
  const fleet = [
    { name: 'Business Class', image: 'images/fleet-business-class.jpg', passengers: 3, bags: 2, factor: 1 },
    { name: 'First Class', image: 'images/fleet-first-class.jpg', passengers: 3, bags: 2, factor: 1.75 },
    { name: 'Premium SUV', image: 'images/fleet-premium-suv.jpg', passengers: 5, bags: 4, factor: 1.3 },
    { name: 'Business Van', image: 'images/fleet-business-van.jpg', passengers: 7, bags: 7, factor: 1.45 }
  ];

  const toInputDate = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');

  const today = new Date();
  dateInput.min = toInputDate(today);
  dateInput.value = toInputDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));

  // Trip type tabs. "Airport" is a one-way trip with the pickup prefilled.
  $('.booking__tabs', booking).addEventListener('click', (event) => {
    const tab = event.target.closest('button');
    if (!tab) return;

    $$('.booking__tabs button', booking).forEach((button) => {
      button.setAttribute('aria-selected', String(button === tab));
    });

    const mode = tab.dataset.mode;
    booking.dataset.mode = mode === 'airport' ? 'oneway' : mode;

    if (mode === 'airport') {
      pickup.value = 'Gold Coast Airport (OOL)';
      dropoff.focus();
    }

    quote.hidden = true;
  });

  $('#swap').addEventListener('click', () => {
    [pickup.value, dropoff.value] = [dropoff.value, pickup.value];
  });

  const baseFare = (mode, from, to, hours) => {
    if (mode === 'hourly') return hours * 85;
    if (mode === 'day') return 720;
    return 110 + ((from + to).length % 7) * 12;
  };

  const describeTrip = (mode, from, to, hours) => {
    if (mode === 'oneway') return `${escapeHtml(from)} → ${escapeHtml(to)}`;
    if (mode === 'hourly') return `${escapeHtml(from)} · ${hours} hours`;
    return `${escapeHtml(from)} · full day (8 hours)`;
  };

  const describeWhen = () => {
    const date = new Date(`${dateInput.value}T00:00`);
    const day = Number.isNaN(date.getTime())
      ? ''
      : `${date.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })} at `;
    return day + escapeHtml($('#time').value);
  };

  booking.addEventListener('submit', (event) => {
    event.preventDefault();

    const mode = booking.dataset.mode;
    const from = pickup.value.trim();
    const to = dropoff.value.trim();
    quote.hidden = false;

    if (!from || (mode === 'oneway' && !to)) {
      quote.innerHTML = `<p class="quote__error">Please enter a pickup${mode === 'oneway' ? ' and drop-off' : ''} location to see prices.</p>`;
      (from ? dropoff : pickup).focus();
      return;
    }

    const hours = parseInt($('#hours').value, 10);
    const passengers = Number($('#passengers').value);
    const base = baseFare(mode, from, to, hours);

    const options = fleet
      .filter((car) => car.passengers >= passengers)
      .map((car) => `
        <button type="button" class="quote-option" aria-pressed="false">
          <img src="${car.image}" alt="">
          <span><b>${car.name}</b><small>${car.passengers} guests · ${car.bags} bags</small></span>
          <span class="quote-option__price">$${Math.round(base * car.factor)}</span>
        </button>`)
      .join('');

    quote.innerHTML = `
      <h3>Choose your vehicle</h3>
      <p class="quote__summary">${describeTrip(mode, from, to, hours)} · ${describeWhen()} · ${passengers} passenger${passengers > 1 ? 's' : ''}</p>
      <div class="quote__options">${options}</div>
      <div class="quote__actions">
        <p class="note">Fixed fares include GST, tolls on the quoted route and waiting time. Add flight details and extras on the next step.</p>
        <button type="button" class="btn" id="quote-continue" disabled>Continue <span class="arrow" aria-hidden="true">→</span></button>
      </div>
      <p class="preview-note" role="status" hidden>This is a design preview. The live website continues to extras, details and secure payment.</p>`;

    const choices = $$('.quote-option', quote);

    choices.forEach((choice) => {
      choice.addEventListener('click', () => {
        choices.forEach((item) => item.setAttribute('aria-pressed', String(item === choice)));
        $('#quote-continue').disabled = false;
      });
    });

    $('#quote-continue').addEventListener('click', () => {
      $('.preview-note', quote).hidden = false;
    });
  });

  /* Back to top button
     ------------------------------------------------------------------ */
  const backToTop = $('#back-to-top');

  window.addEventListener('scroll', () => {
    backToTop.classList.toggle('is-visible', window.scrollY > 900);
  }, { passive: true });
})();
