const API_URL = "https://open.er-api.com/v6/latest/";

const DEFAULT_USER = {
    name: "ElijahCodex",
    email: "akeconstant8@gmail.com",
    password: "maranatha1212"
};

const elements = {
    montant: document.getElementById("montant"),
    from: document.getElementById("from"),
    to: document.getElementById("to"),
    resultat: document.getElementById("resultat"),
    rateInfo: document.getElementById("rate-info"),
    form: document.getElementById("converter-form"),
    swapButton: document.getElementById("swap"),
    convertButton: document.getElementById("convertBtn")
};

const currencyOptions = [
    { code: "USD", name: "Dollar américain", country: "États-Unis", flag: "https://flagcdn.com/w40/us.png" },
    { code: "EUR", name: "Euro", country: "Union européenne", flag: "https://flagcdn.com/w40/eu.png" },
    { code: "GBP", name: "Livre sterling", country: "Royaume-Uni", flag: "https://flagcdn.com/w40/gb.png" },
    { code: "XOF", name: "Franc CFA", country: "Côte d’Ivoire", flag: "https://flagcdn.com/w40/ci.png" },
    { code: "CAD", name: "Dollar canadien", country: "Canada", flag: "https://flagcdn.com/w40/ca.png" },
    { code: "JPY", name: "Yen japonais", country: "Japon", flag: "https://flagcdn.com/w40/jp.png" },
    { code: "CNY", name: "Yuan chinois", country: "Chine", flag: "https://flagcdn.com/w40/cn.png" },
    { code: "AUD", name: "Dollar australien", country: "Australie", flag: "https://flagcdn.com/w40/au.png" },
    { code: "CHF", name: "Franc suisse", country: "Suisse", flag: "https://flagcdn.com/w40/ch.png" },
    { code: "NGN", name: "Naira nigérian", country: "Nigeria", flag: "https://flagcdn.com/w40/ng.png" },
    { code: "ZAR", name: "Rand sud-africain", country: "Afrique du Sud", flag: "https://flagcdn.com/w40/za.png" },
    { code: "MAD", name: "Dirham marocain", country: "Maroc", flag: "https://flagcdn.com/w40/ma.png" }
];

const body = document.body;
const darkBtn = document.getElementById("darkBtn");
const logoutBtnApp = document.getElementById("logoutBtnApp");
const authContainer = document.getElementById("authContainer");
const appShell = document.getElementById("appShell");
const sidebarLinks = document.querySelectorAll('.sidebar a');
const profileNameDisplay = document.getElementById("profileNameDisplay");
const profileEmailDisplay = document.getElementById("profileEmailDisplay");
const authTabs = document.querySelectorAll(".auth-tab");
const authForms = document.querySelectorAll(".auth-form");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const forgotForm = document.getElementById("forgotForm");
const loginMessage = document.getElementById("loginMessage");
const registerMessage = document.getElementById("registerMessage");
const forgotMessage = document.getElementById("forgotMessage");

let rateCache = null;
let rateCacheTimestamp = 0;
let rateRequestPromise = null;
let conversionTimeout = null;

function formatNumber(value) {
    return new Intl.NumberFormat("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(value);
}

function setLoadingState(isLoading) {
    if (elements.convertButton) {
        elements.convertButton.disabled = isLoading;
        elements.convertButton.innerHTML = isLoading ? '<i class="fa-solid fa-spinner fa-spin"></i> Conversion...' : '<i class="fa-solid fa-arrow-right"></i> Convertir';
    }

    if (elements.resultat) {
        if (isLoading) {
            elements.resultat.innerHTML = '<div class="loading-state"><i class="fa-solid fa-spinner fa-spin"></i><span>Récupération des taux...</span></div>';
        }
    }
}

function showError(message) {
    elements.resultat.innerHTML = message;
    elements.rateInfo.textContent = "";
}

function renderResult(amount, from, to, rate, updatedAt) {
    const conversion = amount * rate;
    const formattedDate = new Date(updatedAt * 1000).toLocaleString("fr-FR");

    elements.resultat.innerHTML = `
        <div>${formatNumber(amount)} ${from} =</div>
        <div><strong>${formatNumber(conversion)} ${to}</strong></div>
    `;
    elements.rateInfo.textContent = `Taux : 1 ${from} = ${rate.toFixed(4)} ${to} • Mise à jour : ${formattedDate}`;
}

function applySavedTheme() {
    if (localStorage.getItem("theme") === "dark") {
        body.classList.add("dark");
    }
}

function showAuthScreen() {
    authContainer.classList.remove("hidden");
    appShell.classList.add("hidden");
}

function showAppScreen() {
    authContainer.classList.add("hidden");
    appShell.classList.remove("hidden");
}

function updateProfileUI() {
    const user = JSON.parse(localStorage.getItem("currentUser") || "null");

    if (user) {
        profileNameDisplay.textContent = user.name;
        profileEmailDisplay.textContent = user.email;
        showAppScreen();
    } else {
        profileNameDisplay.textContent = DEFAULT_USER.name;
        profileEmailDisplay.textContent = DEFAULT_USER.email;
        showAuthScreen();
    }
}

function toggleTheme() {
    body.classList.toggle("dark");

    if (body.classList.contains("dark")) {
        localStorage.setItem("theme", "dark");
    } else {
        localStorage.setItem("theme", "light");
    }
}

async function fetchRates(baseCode) {
    const now = Date.now();
    if (rateCache && rateCache.baseCode === baseCode && now - rateCacheTimestamp < 60000) {
        return rateCache.data;
    }

    if (rateRequestPromise && rateRequestPromise.baseCode === baseCode) {
        return rateRequestPromise.promise;
    }

    rateRequestPromise = {
        baseCode,
        promise: (async () => {
            const response = await fetch(`${API_URL}${baseCode}`);
            if (!response.ok) {
                throw new Error("Impossible de récupérer les taux.");
            }

            const data = await response.json();
            rateCache = { baseCode, data };
            rateCacheTimestamp = Date.now();
            return data;
        })()
    };

    try {
        return await rateRequestPromise.promise;
    } finally {
        rateRequestPromise = null;
    }
}

function scheduleConversion() {
    if (conversionTimeout) {
        window.clearTimeout(conversionTimeout);
    }

    conversionTimeout = window.setTimeout(() => {
        convertir();
    }, 250);
}

async function convertir(event) {
    if (event) {
        event.preventDefault();
    }

    const montant = Number(elements.montant.value);
    const from = elements.from.value;
    const to = elements.to.value;

    if (!Number.isFinite(montant) || montant <= 0) {
        showError("Veuillez entrer un montant valide.");
        return;
    }

    setLoadingState(true);
    elements.resultat.innerHTML = "Conversion en cours...";
    elements.rateInfo.textContent = "";

    try {
        const data = await fetchRates(from);
        const taux = data?.rates?.[to];

        if (!taux) {
            throw new Error("Cette devise n’est pas disponible.");
        }

        renderResult(montant, from, to, taux, data.time_last_update_unix);
    } catch (error) {
        showError("Erreur de connexion à l’API. Veuillez réessayer.");
    } finally {
        setLoadingState(false);
    }
}

function swapCurrencies() {
    const temp = elements.from.value;
    elements.from.value = elements.to.value;
    elements.to.value = temp;
    convertir();
}

function renderFlagMarkup(flag, alt = "") {
    if (!flag) return "";
    return `<img class="currency-flag-img" src="${flag}" alt="${alt}" loading="lazy">`;
}

function renderCurrencySelectors() {
    document.querySelectorAll('.currency-select').forEach((select) => {
        const target = select.dataset.target;
        const toggle = select.querySelector('.currency-select-toggle');
        const label = toggle.querySelector('.currency-select-label');
        const options = select.querySelector('.currency-options');
        const search = select.querySelector('.currency-search');
        const hiddenInput = document.getElementById(target);
        const current = currencyOptions.find((item) => item.code === hiddenInput.value) || currencyOptions[0];

        label.innerHTML = `
            <div class="currency-select-chip">
                ${renderFlagMarkup(current.flag, current.code)}
                <div class="currency-select-chip-text">
                    <span>${current.code}</span>
                    <small>${current.country}</small>
                </div>
            </div>
        `;

        const renderOptions = (filter = "") => {
            const filtered = currencyOptions.filter((item) => {
                const query = filter.toLowerCase();
                return item.code.toLowerCase().includes(query) || item.name.toLowerCase().includes(query) || item.country.toLowerCase().includes(query);
            });

            options.innerHTML = filtered.map((item) => `
                <div class="currency-option ${item.code === hiddenInput.value ? 'active' : ''}" data-code="${item.code}">
                    ${renderFlagMarkup(item.flag, item.code)}
                    <div class="currency-option-text">
                        <span class="currency-option-main">${item.code} · ${item.name}</span>
                        <small>${item.country}</small>
                    </div>
                </div>
            `).join('');

            options.querySelectorAll('.currency-option').forEach((option) => {
                option.addEventListener('click', () => {
                    hiddenInput.value = option.dataset.code;
                    renderCurrencySelectors();
                    select.classList.remove('open');
                    convertir();
                });
            });
        };

        renderOptions();

        toggle.addEventListener('click', (event) => {
            event.stopPropagation();
            document.querySelectorAll('.currency-select').forEach((other) => {
                if (other !== select) {
                    other.classList.remove('open');
                }
            });
            select.classList.toggle('open');
            search.focus();
        });

        search.addEventListener('input', (event) => renderOptions(event.target.value));
    });
}

function updateRateCards(rates) {
    document.querySelectorAll('[data-rate-card]').forEach((card) => {
        const code = card.dataset.rateCard;
        const valueNode = card.querySelector('[data-rate-value]');

        if (!valueNode || !rates) return;

        let text = "—";

        if (code === "USD") {
            text = `≈ ${formatNumber(rates.XOF || 0)} XOF`;
        } else if (code === "EUR") {
            text = `≈ ${formatNumber((rates.XOF || 0) / (rates.EUR || 1))} XOF`;
        } else if (code === "GBP") {
            text = `≈ ${formatNumber((rates.XOF || 0) / (rates.GBP || 1))} XOF`;
        } else if (code === "XOF") {
            text = `≈ ${formatNumber(1 / (rates.XOF || 1))} USD`;
        }

        valueNode.textContent = text;
    });
}

async function refreshLiveRates() {
    try {
        const response = await fetch(`${API_URL}USD`);
        if (!response.ok) return;
        const data = await response.json();
        updateRateCards(data?.rates || {});
    } catch (error) {
        console.warn("Impossible de mettre à jour les cartes de taux", error);
    }
}

function renderRateChart() {
    const chart = document.getElementById('rateChart');
    if (!chart) return;

    const values = [600, 603, 601, 605, 607, 606, 608];
    const width = 360;
    const height = 220;
    const padding = 28;
    const max = Math.max(...values);
    const min = Math.min(...values);
    const range = max - min || 1;

    const points = values.map((value, index) => {
        const x = padding + (index / (values.length - 1)) * (width - padding * 2);
        const y = height - padding - ((value - min) / range) * (height - padding * 2);
        return `${x},${y}`;
    }).join(' ');

    const labels = values.map((value, index) => {
        const x = padding + (index / (values.length - 1)) * (width - padding * 2);
        const y = height - padding - ((value - min) / range) * (height - padding * 2);
        return `<circle class="chart-point" cx="${x}" cy="${y}" r="4"></circle><text class="chart-label" x="${x}" y="${height - 8}" text-anchor="middle">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][index]}</text>`;
    }).join('');

    chart.innerHTML = `
        <rect x="0" y="0" width="${width}" height="${height}" rx="20" fill="rgba(15, 23, 42, 0.03)"></rect>
        <g>
            <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="rgba(148, 163, 184, 0.35)"></line>
            <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" stroke="rgba(148, 163, 184, 0.35)"></line>
        </g>
        <polyline points="${points}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>
        ${labels}
    `;
}

function bindEvents() {
    sidebarLinks.forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            sidebarLinks.forEach((item) => item.parentElement.classList.remove("active"));
            link.parentElement.classList.add("active");
        });
    });

    renderCurrencySelectors();
    renderRateChart();

    if (elements.swapButton) {
        elements.swapButton.addEventListener("click", swapCurrencies);
    }

    [elements.montant, elements.from, elements.to].forEach((element) => {
        element.addEventListener("input", () => scheduleConversion());
        element.addEventListener("change", () => convertir());
    });

    if (elements.form) {
        elements.form.addEventListener("submit", convertir);
    }

    if (darkBtn) {
        darkBtn.addEventListener("click", toggleTheme);
    }

    if (logoutBtnApp) {
        logoutBtnApp.addEventListener("click", () => {
            localStorage.removeItem("currentUser");
            updateProfileUI();
        });
    }

    authTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            authTabs.forEach((btn) => btn.classList.remove("active"));
            authForms.forEach((form) => form.classList.remove("active"));
            tab.classList.add("active");
            document.getElementById(tab.dataset.form).classList.add("active");
        });
    });

    if (loginForm) {
        loginForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;
            const savedUser = JSON.parse(localStorage.getItem("user") || "null");

            if (savedUser && savedUser.email === email && savedUser.password === password) {
                localStorage.setItem("currentUser", JSON.stringify(savedUser));
                updateProfileUI();
                loginMessage.textContent = "Connexion réussie.";
            } else if (email === DEFAULT_USER.email && password === DEFAULT_USER.password) {
                localStorage.setItem("currentUser", JSON.stringify(DEFAULT_USER));
                updateProfileUI();
                loginMessage.textContent = "Connexion réussie.";
            } else {
                loginMessage.textContent = "Email ou mot de passe incorrect.";
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const name = document.getElementById("registerName").value.trim();
            const email = document.getElementById("registerEmail").value.trim();
            const password = document.getElementById("registerPassword").value;

            if (!name || !email || !password) {
                registerMessage.textContent = "Veuillez remplir tous les champs.";
                return;
            }

            const user = { name, email, password };
            localStorage.setItem("user", JSON.stringify(user));
            localStorage.setItem("currentUser", JSON.stringify(user));
            updateProfileUI();
            registerMessage.textContent = "Compte créé avec succès.";
        });
    }

    if (forgotForm) {
        forgotForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const email = document.getElementById("forgotEmail").value.trim();
            const newPassword = document.getElementById("forgotPassword").value;
            const savedUser = JSON.parse(localStorage.getItem("user") || "null");

            if (savedUser && savedUser.email === email) {
                savedUser.password = newPassword;
                localStorage.setItem("user", JSON.stringify(savedUser));
                localStorage.setItem("currentUser", JSON.stringify(savedUser));
                forgotMessage.textContent = "Mot de passe réinitialisé avec succès.";
                updateProfileUI();
            } else if (email === DEFAULT_USER.email) {
                localStorage.setItem("user", JSON.stringify(DEFAULT_USER));
                localStorage.setItem("currentUser", JSON.stringify(DEFAULT_USER));
                forgotMessage.textContent = "Mot de passe réinitialisé avec succès.";
                updateProfileUI();
            } else {
                forgotMessage.textContent = "Aucun compte ne correspond à cet email.";
            }
        });
    }

    window.addEventListener("load", () => {
        elements.montant.value = 1;
        refreshLiveRates();
        convertir();
        updateProfileUI();
    });
}

bindEvents();
applySavedTheme();
updateProfileUI();