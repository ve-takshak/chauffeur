(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* Mobile navigation
     ------------------------------------------------------------------ */
  const navbar = $('#navbar');
  const navToggle = $('#nav-toggle');

  const setMenu = (open) => {
    navbar.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  navToggle.addEventListener('click', () => setMenu(!navbar.classList.contains('is-open')));
  $$('#nav-links a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

  /* Booking widget
     ------------------------------------------------------------------ */
  const booking = $('#booking');
  const pickup = $('#pickup');
  const dropoff = $('#dropoff');
  const dateInput = $('#date');
  const quote = $('#quote');

  const fleet = [
    { name: 'Business Class', image: 'images/fleet-business-class.jpg', passengers: 3, bags: 2 },
    { name: 'First Class', image: 'images/fleet-first-class.jpg', passengers: 3, bags: 2 },
    { name: 'Luxury SUV', image: 'images/fleet-luxury-suv.jpg', passengers: 5, bags: 4 },
    { name: 'People Mover', image: 'images/fleet-people-mover.jpg', passengers: 7, bags: 7 }
  ];

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  const toInputDate = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');

  // Default to tomorrow and block past dates.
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

  const describeTrip = (mode, from, to) => {
    if (mode === 'oneway') return `${escapeHtml(from)} → ${escapeHtml(to)}`;
    if (mode === 'hourly') return `${escapeHtml(from)} · ${escapeHtml($('#hours').value)}`;
    return `${escapeHtml(from)} · full day`;
  };

  const formatDate = (value) => {
    const date = new Date(`${value}T00:00`);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
  };

  booking.addEventListener('submit', (event) => {
    event.preventDefault();

    const mode = booking.dataset.mode;
    const from = pickup.value.trim();
    const to = dropoff.value.trim();
    quote.hidden = false;

    if (!from || (mode === 'oneway' && !to)) {
      const missing = mode === 'oneway' ? 'a pickup and drop-off' : 'a pickup';
      quote.innerHTML = `<p class="quote__error">Please enter ${missing} location to see available vehicles.</p>`;
      (from ? dropoff : pickup).focus();
      return;
    }

    const passengers = Number($('#passengers').value);
    const options = fleet
      .filter((car) => car.passengers >= passengers)
      .map((car) => `
        <button type="button" class="quote-option" aria-pressed="false">
          <img src="${car.image}" alt="">
          <span><b>${car.name}</b><small>Up to ${car.passengers} guests · ${car.bags} bags</small></span>
        </button>`)
      .join('');

    quote.innerHTML = `
      <h3>Choose your vehicle</h3>
      <p class="quote__summary">
        ${describeTrip(mode, from, to)} · ${formatDate(dateInput.value)} at ${escapeHtml($('#time').value)}
        · ${passengers} ${passengers === 1 ? 'passenger' : 'passengers'}
      </p>
      <div class="quote__options">${options}</div>
      <div class="quote__footer">
        <span>Your fixed fare, including GST, is shown before you pay.</span>
        <button type="button" class="btn btn--dark" disabled>Continue</button>
      </div>
      <p class="preview-note" role="status" hidden>This is a design preview. The live website continues to extras, details and secure payment.</p>`;

    const continueButton = $('.quote__footer .btn', quote);

    $$('.quote-option', quote).forEach((option) => {
      option.addEventListener('click', () => {
        $$('.quote-option', quote).forEach((item) => item.setAttribute('aria-pressed', String(item === option)));
        continueButton.disabled = false;
      });
    });

    continueButton.addEventListener('click', () => {
      $('.preview-note', quote).hidden = false;
    });
  });
})();
