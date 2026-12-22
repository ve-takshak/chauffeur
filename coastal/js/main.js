(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  /* Header
     ------------------------------------------------------------------ */
  const header = $('#header');
  const burger = $('#burger');

  const setMenu = (open) => {
    header.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  burger.addEventListener('click', () => setMenu(!header.classList.contains('is-open')));
  $$('#nav a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

  window.addEventListener('scroll', () => {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }, { passive: true });

  /* Places — approximate coordinates, used for distance estimates
     ------------------------------------------------------------------ */
  const places = {
    'Gold Coast Airport (OOL)': [-28.1644, 153.5047],
    'Brisbane Airport (BNE), Domestic': [-27.3842, 153.1175],
    'Brisbane Airport (BNE), International': [-27.3942, 153.1218],
    'Surfers Paradise': [-28.0023, 153.4145],
    'Broadbeach': [-28.0270, 153.4310],
    'Main Beach': [-27.9790, 153.4270],
    'Southport': [-27.9670, 153.4000],
    'Burleigh Heads': [-28.0880, 153.4500],
    'Robina': [-28.0770, 153.3850],
    'Coolangatta': [-28.1690, 153.5370],
    'Brisbane CBD': [-27.4698, 153.0251],
    'South Bank': [-27.4810, 153.0230],
    'Fortitude Valley': [-27.4570, 153.0350],
    'Brisbane International Cruise Terminal': [-27.4020, 153.1580],
    'Byron Bay': [-28.6474, 153.6020],
    'Tweed Heads': [-28.1760, 153.5410],
    'Sunshine Coast': [-26.6550, 153.0900],
    'Noosa': [-26.3940, 153.0900],
    'Toowoomba': [-27.5606, 151.9539]
  };

  // Road distances we know well: [km, minutes].
  const knownRoutes = {
    'Surfers Paradise|Brisbane CBD': [80, 65],
    'Brisbane Airport (BNE), Domestic|Surfers Paradise': [90, 70],
    'Surfers Paradise|Brisbane Airport (BNE), International': [90, 70],
    'Surfers Paradise|Byron Bay': [100, 75],
    'Surfers Paradise|Sunshine Coast': [180, 120],
    'Surfers Paradise|Noosa': [215, 150],
    'Brisbane CBD|Noosa': [140, 105]
  };

  $('#places').innerHTML = Object.keys(places)
    .map((place) => `<option value="${escapeHtml(place)}">`)
    .join('');

  const estimate = (from, to) => {
    const known = knownRoutes[`${from}|${to}`] || knownRoutes[`${to}|${from}`];
    if (known) return { km: known[0], minutes: known[1] };

    const a = places[from];
    const b = places[to];
    if (!a || !b) return null;

    // Straight-line distance, padded to approximate the road distance.
    const rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad;
    const dLng = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
    const straight = 2 * 6371 * Math.asin(Math.sqrt(h));
    const km = straight * (straight < 25 ? 1.35 : 1.2);
    const minutes = (km / (km < 30 ? 50 : 80)) * 60 + 5;

    return {
      km: Math.max(5, Math.round(km / 5) * 5),
      minutes: Math.max(10, Math.round(minutes / 5) * 5)
    };
  };

  const formatDuration = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (!hours) return `${rest} min`;
    return `${hours} hr${rest ? ` ${rest} min` : ''}`;
  };

  /* Booking widget
     ------------------------------------------------------------------ */
  const booking = $('#book');
  const tripStep = $('#booking-trip');
  const vehicleStep = $('#booking-vehicle');
  const pickup = $('#pickup');
  const dropoff = $('#dropoff');
  const dateInput = $('#date');
  const errorBox = $('#booking-error');

  const toInputDate = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');

  const today = new Date();
  dateInput.min = toInputDate(today);
  dateInput.value = toInputDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));

  const setMode = (mode) => {
    booking.dataset.mode = mode;
    $('#route-box').classList.toggle('has-dropoff', mode === 'oneway');
    $$('.segmented button', booking).forEach((button) => {
      button.setAttribute('aria-selected', String(button.dataset.mode === mode));
    });
  };

  const showTripStep = () => {
    vehicleStep.hidden = true;
    tripStep.hidden = false;
    errorBox.hidden = true;
  };

  const showError = (message, field) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
    field.focus();
  };

  $('.segmented', booking).addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    setMode(button.dataset.mode);
    errorBox.hidden = true;
  });

  $('#swap').addEventListener('click', () => {
    [pickup.value, dropoff.value] = [dropoff.value, pickup.value];
  });

  // Passenger and luggage counters.
  const limits = { passengers: [1, 7], bags: [0, 7] };
  const counts = { passengers: 2, bags: 1 };

  const renderCounters = () => {
    Object.keys(counts).forEach((key) => {
      $(`#${key}`).textContent = counts[key];
      $$(`[data-counter="${key}"]`, booking).forEach((button) => {
        const step = Number(button.dataset.step);
        button.disabled = (step < 0 && counts[key] <= limits[key][0])
          || (step > 0 && counts[key] >= limits[key][1]);
      });
    });
  };

  $$('.stepper button', booking).forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.counter;
      const [min, max] = limits[key];
      counts[key] = Math.min(max, Math.max(min, counts[key] + Number(button.dataset.step)));
      renderCounters();
    });
  });

  renderCounters();

  // Step 2 — choose a vehicle.
  const fleet = [
    { name: 'Business Class', image: 'images/fleet-business-class.jpg', passengers: 3, bags: 2, examples: 'E-Class, 5 Series or similar' },
    { name: 'First Class', image: 'images/fleet-first-class.jpg', passengers: 3, bags: 2, examples: 'S-Class, 7 Series or similar' },
    { name: 'Luxury SUV', image: 'images/fleet-luxury-suv.jpg', passengers: 5, bags: 4, examples: 'Range Rover, GLS or similar' },
    { name: 'People Mover', image: 'images/fleet-people-mover.jpg', passengers: 7, bags: 7, examples: 'V-Class, Granvia or similar' }
  ];

  const tick = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>';
  const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

  const describeWhen = () => {
    const date = new Date(`${dateInput.value}T00:00`);
    const day = Number.isNaN(date.getTime())
      ? ''
      : `${date.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })} at `;
    return day + escapeHtml($('#time').value);
  };

  const describeTrip = (mode, from, to) => {
    if (mode === 'hourly') return { title: `${escapeHtml(from)} · ${$('#hours').value} hours`, extra: '' };
    if (mode === 'day') return { title: `${escapeHtml(from)} · full day, 8 hours`, extra: '' };

    const trip = estimate(from, to);
    return {
      title: `${escapeHtml(from)} → ${escapeHtml(to)}`,
      extra: trip ? ` · about ${trip.km} km, ${formatDuration(trip.minutes)}` : ''
    };
  };

  const vehicleOption = (car, index) => {
    let unavailable = '';
    if (counts.passengers > car.passengers) unavailable = `Seats up to ${car.passengers} passengers`;
    else if (counts.bags > car.bags) unavailable = `Fits up to ${car.bags} large bags`;

    const details = unavailable || `Up to ${car.passengers} passengers · ${car.bags} bags · ${car.examples}`;

    return `
      <button type="button" class="vehicle-option" role="radio" aria-checked="false" data-index="${index}"${unavailable ? ' aria-disabled="true"' : ''}>
        <img src="${car.image}" alt="">
        <span><b>${car.name}</b><small>${details}</small></span>
        <span class="vehicle-option__tick">${tick}</span>
      </button>`;
  };

  booking.addEventListener('submit', (event) => {
    event.preventDefault();

    const mode = booking.dataset.mode;
    const from = pickup.value.trim();
    const to = dropoff.value.trim();

    if (!from || (mode === 'oneway' && !to)) {
      showError(`Please enter a pickup${mode === 'oneway' ? ' and a drop-off' : ''} location.`, from ? dropoff : pickup);
      return;
    }

    if (mode === 'oneway' && from.toLowerCase() === to.toLowerCase()) {
      showError('Pickup and drop-off need to be different places.', dropoff);
      return;
    }

    errorBox.hidden = true;

    const trip = describeTrip(mode, from, to);
    const people = `${plural(counts.passengers, 'passenger')}, ${plural(counts.bags, 'large bag')}`;

    vehicleStep.innerHTML = `
      <div class="picker__head">
        <div>
          <p class="picker__step">Step 2 of 4</p>
          <h3>Choose your vehicle</h3>
        </div>
        <button type="button" class="link-button" id="edit-trip">Edit trip</button>
      </div>
      <p class="picker__summary"><b>${trip.title}</b>${describeWhen()} · ${people}${trip.extra}</p>
      <div class="picker__options" role="radiogroup" aria-label="Vehicle class">
        ${fleet.map(vehicleOption).join('')}
      </div>
      <div class="picker__foot">
        <p>Your fixed fare, including GST, is shown on the next step with any extras.</p>
        <button type="button" class="btn btn--clay" id="continue" disabled>Continue <span class="btn__arrow" aria-hidden="true">→</span></button>
      </div>
      <p class="preview-note" role="status" hidden>This is a design preview. The live website continues to extras, details and secure payment.</p>`;

    tripStep.hidden = true;
    vehicleStep.hidden = false;

    const options = $$('.vehicle-option', vehicleStep);

    options.forEach((option) => {
      option.addEventListener('click', () => {
        if (option.getAttribute('aria-disabled') === 'true') return;
        options.forEach((item) => item.setAttribute('aria-checked', String(item === option)));
        $('#continue').disabled = false;
      });
    });

    $('#continue').addEventListener('click', () => {
      $('.preview-note', vehicleStep).hidden = false;
    });

    $('#edit-trip').addEventListener('click', () => {
      showTripStep();
      pickup.focus();
    });

    const firstAvailable = $('.vehicle-option:not([aria-disabled])', vehicleStep);
    if (firstAvailable) firstAvailable.focus({ preventScroll: true });
  });

  /* Popular routes and coverage links prefill the booking form
     ------------------------------------------------------------------ */
  $('#route-list').addEventListener('click', (event) => {
    const route = event.target.closest('.route');
    if (!route) return;

    setMode('oneway');
    showTripStep();
    pickup.value = route.dataset.from;
    dropoff.value = route.dataset.to;
    booking.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  $$('.area a[data-place]').forEach((link) => {
    link.addEventListener('click', () => {
      setMode('oneway');
      showTripStep();
      dropoff.value = link.dataset.place;
    });
  });
})();
