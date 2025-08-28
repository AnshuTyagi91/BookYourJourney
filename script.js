// ------- App State -------
const state = {
    mode: 'train', // 'train' | 'flight'
    search: null,
    results: [],
    selectedOption: null,
    selectedSeats: new Set(),
    pricing: null,
};

// ------- Helpers -------
const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => Array.from(root.querySelectorAll(q));
const fmt = (n) => {
    const c = $('#currency').value; // 'INR' 'USD' 'EUR'
    const symbols = { INR: '₹', USD: '$', EUR: '€' };
    return `${symbols[c] || ''}${n.toLocaleString()}`;
};
const setView = (id) => {
    $$('[id^=view-]').forEach(el => el.classList.add('hide'));
    $('#view-' + id)?.classList.remove('hide');
    updateSteps(id);
    location.hash = id;
};
const randRef = () => 'SB' + Math.random().toString(36).slice(2, 8).toUpperCase();

// ------- Mode Toggle -------
const modeTrainBtn = $('#mode-train');
const modeFlightBtn = $('#mode-flight');
function setMode(mode) {
    state.mode = mode;
    modeTrainBtn.classList.toggle('active', mode === 'train');
    modeTrainBtn.setAttribute('aria-selected', mode === 'train');
    modeFlightBtn.classList.toggle('active', mode === 'flight');
    modeFlightBtn.setAttribute('aria-selected', mode === 'flight');
    $('#results-title').textContent = `Available ${mode === 'train' ? 'trains' : 'flights'}`;
    $('#seat-title').textContent = `Choose your ${mode === 'train' ? 'berths/seats' : 'seats'}`;
    $('#seatMeta').textContent = mode === 'train' ? 'Typical coach: 2+2 layout, aisle in the middle.' : 'Typical cabin: 3+3 layout with aisle.';
}
modeTrainBtn.addEventListener('click', () => setMode('train'));
modeFlightBtn.addEventListener('click', () => setMode('flight'));

// ------- Search Form -------
$('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const passengers = parseInt(data.passengers || '1', 10);
    state.search = {
        from: data.from.trim(),
        to: data.to.trim(),
        date: data.date,
        passengers,
        class: data.class,
        tripType: data.tripType,
    };
    generateResults();
    setView('results');
});

$('#backToSearch').addEventListener('click', () => setView('search'));

function generateResults() {
    // Demo data generator
    const base = state.mode === 'train' ? 499 : 2999;
    const speed = $('#filters').value; // affects duration/price
    const list = [];
    for (let i = 0; i < 5; i++) {
        const depH = 7 + i * 2;
        const durationH = speed === 'fastest' ? 2 + (i % 2) : speed === 'cheapest' ? 5 + (i % 3) : 3 + (i % 3);
        const price = Math.round(base * (1 + i * 0.18) * (state.search.class === 'business' ? 2.1 : state.search.class === 'premium' ? 1.5 : 1));
        list.push({
            id: `${state.mode}-${i}`,
            name: state.mode === 'train' ? `Shatabdi ${12000 + i}` : `Swift Air ${i + 101}`,
            from: state.search.from,
            to: state.search.to,
            depart: `${String(depH).padStart(2, '0')}:00`,
            arrive: `${String((depH + durationH) % 24).padStart(2, '0')}:00`,
            duration: `${durationH}h 00m`,
            price,
            class: state.search.class,
        });
    }
    state.results = list;
    renderResults();
}

function renderResults() {
    const listEl = $('#resultsList');
    listEl.innerHTML = '';
    state.results.forEach(opt => {
        const card = document.createElement('div');
        card.className = 'card result';
        card.innerHTML = `
          <div>
            <h4>${opt.name}</h4>
            <div class="muted">${opt.from} → ${opt.to}</div>
          </div>
          <div>
            <div>${opt.depart} → ${opt.arrive}</div>
            <div class="muted">${opt.duration}</div>
          </div>
          <div>
            <div class="pill">${opt.class}</div>
            <div class="muted mt-1">${state.mode === 'train' ? 'Coach' : 'Aircraft'} · Demo</div>
          </div>
          <div class="right">
            <div style="font-size:1.1rem; font-weight:800;">${fmt(opt.price)}</div>
            <button class="btn mt-1" data-book="${opt.id}">Book</button>
          </div>
        `;
        listEl.appendChild(card);
    });
    listEl.addEventListener('click', (e) => {
        const id = e.target.closest('button')?.dataset.book;
        if (!id) return;
        state.selectedOption = state.results.find(r => r.id === id);
        buildSeatMap();
        setView('seats');
    }, { once: true });
}

// ------- Seat Map -------
function buildSeatMap() {
    state.selectedSeats = new Set();
    $('#seatCount').textContent = '0';
    $('#seatMax').textContent = state.search.passengers;

    const grid = $('#seatGrid');
    grid.innerHTML = '';

    const isFlight = state.mode === 'flight';
    // Layouts
    const rows = isFlight ? 18 : 12;
    const seatsPerSide = isFlight ? 3 : 2; // 3+3 vs 2+2

    for (let r = 1; r <= rows; r++) {
        const row = document.createElement('div');
        row.className = 'seat-row';

        for (let s = 0; s < seatsPerSide; s++) {
            row.appendChild(makeSeat(r, String.fromCharCode(65 + s)));
        }
        // aisle
        const aisle = document.createElement('div');
        aisle.className = 'seat aisle';
        aisle.textContent = '';
        row.appendChild(aisle);
        for (let s = 0; s < seatsPerSide; s++) {
            row.appendChild(makeSeat(r, String.fromCharCode(65 + seatsPerSide + s)));
        }
        grid.appendChild(row);
    }

    // Pre-book a few seats
    $$('.seat').forEach((el, idx) => {
        if (el.classList.contains('aisle')) return;
        if (idx % 17 === 0) el.classList.add('booked');
    });

    grid.addEventListener('click', onSeatClick);
    $('#toSummary').disabled = true;
}

function makeSeat(rowNum, seatLetter) {
    const seat = document.createElement('div');
    seat.className = 'seat';
    const id = `${rowNum}${seatLetter}`;
    seat.dataset.id = id;
    seat.setAttribute('role', 'gridcell');
    seat.setAttribute('aria-label', `Seat ${id}`);
    seat.textContent = seatLetter + rowNum;
    return seat;
}

function onSeatClick(e) {
    const target = e.target.closest('.seat');
    if (!target || target.classList.contains('aisle') || target.classList.contains('booked')) return;
    const id = target.dataset.id;
    const max = state.search.passengers;
    if (state.selectedSeats.has(id)) {
        state.selectedSeats.delete(id);
        target.classList.remove('selected');
    } else {
        if (state.selectedSeats.size >= max) return;
        state.selectedSeats.add(id);
        target.classList.add('selected');
    }
    $('#seatCount').textContent = state.selectedSeats.size;
    $('#toSummary').disabled = state.selectedSeats.size !== max;
}

$('#backToResults').addEventListener('click', () => setView('results'));

$('#toSummary').addEventListener('click', () => {
    // Price calc
    const base = state.selectedOption.price;
    const seatFee = 50 * state.selectedSeats.size; // demo seat fee per seat
    const taxes = Math.round(base * 0.12);
    const total = base + seatFee + taxes;
    state.pricing = { base, seatFee, taxes, total };
    renderSummary();
    setView('summary');
});

// ------- Summary -------
function renderSummary() {
    const det = $('#summaryDetails');
    const opt = state.selectedOption;
    det.innerHTML = `
        <div class="row"><strong>Mode</strong><span class="space"></span><span>${state.mode === 'train' ? 'Train' : 'Flight'}</span></div>
        <div class="row"><strong>Route</strong><span class="space"></span><span>${opt.from} → ${opt.to}</span></div>
        <div class="row"><strong>Date</strong><span class="space"></span><span>${state.search.date}</span></div>
        <div class="row"><strong>Departure</strong><span class="space"></span><span>${opt.depart}</span></div>
        <div class="row"><strong>Arrival</strong><span class="space"></span><span>${opt.arrive}</span></div>
        <div class="row"><strong>Class</strong><span class="space"></span><span>${opt.class}</span></div>
        <div class="row"><strong>Passengers</strong><span class="space"></span><span>${state.search.passengers}</span></div>
        <div class="row"><strong>Seats</strong><span class="space"></span><span>${[...state.selectedSeats].join(', ')}</span></div>
      `;

    const price = $('#priceDetails');
    price.innerHTML = `
        <div class="row"><span>Base fare</span><span class="space"></span><strong>${fmt(state.pricing.base)}</strong></div>
        <div class="row"><span>Seat selection</span><span class="space"></span><strong>${fmt(state.pricing.seatFee)}</strong></div>
        <div class="row"><span>Taxes & fees</span><span class="space"></span><strong>${fmt(state.pricing.taxes)}</strong></div>
        <div class="row" style="border-top:1px dashed rgba(255,255,255,.12); padding-top:10px; margin-top:6px;">
          <span>Total</span><span class="space"></span><strong style="font-size:1.2rem;">${fmt(state.pricing.total)}</strong>
        </div>
      `;
}

$('#toPayment').addEventListener('click', () => setView('payment'));
$('#backToSummary').addEventListener('click', () => setView('summary'));

// ------- Payment Tabs -------
$$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const key = tab.dataset.paytab;
        $$('.tab').forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', t === tab); });
        $$('[data-paypanel]').forEach(panel => panel.classList.toggle('hide', panel.dataset.paypanel !== key));
    });
});

// ------- Payment Submit -------
$('#paymentForm').addEventListener('submit', (e) => {
    e.preventDefault();
    // rudimentary mock validation
    const activeTab = $('.tab.active').dataset.paytab;
    if (activeTab === 'card') {
        if (!$('#cardName').value || $('#cardNumber').value.replace(/\s/g, '').length < 16 || $('#cardExpiry').value.length < 4 || $('#cardCVV').value.length < 3) {
            alert('Please enter a valid card (demo).');
            return;
        }
    } else if (activeTab === 'upi') {
        if (!$('#upiId').value.includes('@')) { alert('Enter a valid UPI ID (demo).'); return; }
    }
    $('#ref').textContent = randRef();
    setView('done');
});

// ------- Steps UI -------
const stepsMap = ['search', 'results', 'seats', 'summary', 'payment', 'done'];
function updateSteps(current) {
    $$('.step').forEach((el, idx) => {
        const key = stepsMap[idx];
        el.classList.toggle('active', key === current);
    });
}

// ------- Utilities -------
$('#year').textContent = new Date().getFullYear();

// Hash navigation (optional)
window.addEventListener('hashchange', () => {
    const key = location.hash.replace('#', '');
    if (stepsMap.includes(key)) setView(key);
});

// Initialize
setMode('train');
// Default date = today
const t = new Date();
$('#date').value = t.toISOString().slice(0, 10);