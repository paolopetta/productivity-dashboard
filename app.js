/**
 * PRODUCTIVITY METRICS DASHBOARD - SPA
 * Powered by Vanilla HTML5, Tailwind CSS, PapaParse & Chart.js
 * Instant-Load Architecture (Zero-Wait UI)
 */

// ==========================================
// CONFIGURAZIONE URL CSV GOOGLE FOGLI
// ==========================================
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1RMrxnjeAUikUXmAM8hNcrIaiFHcYgl8UC1pDlMTR_0o/export?format=csv";

// Helper per estrarre l'ID ed esportare in formato CSV da Google Fogli
function extractGoogleSheetId(url) {
    if (!url) return null;
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/) || 
                  url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || 
                  url.match(/id=([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
}

function formatGoogleCsvUrl(url) {
    if (!url) return SHEET_CSV_URL;
    let cleanUrl = url.trim();
    const sheetId = extractGoogleSheetId(cleanUrl);

    if (cleanUrl.includes('format=csv') || cleanUrl.includes('/pub?') || cleanUrl.includes('output=csv')) {
        return cleanUrl;
    }
    if (sheetId) {
        return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
    }
    return cleanUrl;
}

// Dati di Esempio / Fallback se richiesti espressamente dall'utente
const DEMO_CSV_DATA = `"Titolo";"Priorità";"Data Completamento";"Tipo"
"Implementazione login OAuth2";"Alta";"2026-07-23";"Lavoro"
"Fix bug grafica responsive mobile";"Media";"2026-07-23";"Lavoro"
"Allenamento palestra";"Bassa";"2026-07-23";"Personale"
"Refactoring modulo database";"Alta";"2026-07-22";"Lavoro"
"Scrittura documentazione API";"Media";"2026-07-22";"Lavoro"
"Lettura libro produttività";"Bassa";"2026-07-22";"Formazione"
"Setup ambiente di Staging";"Alta";"2026-07-21";"Lavoro"`;

// ==========================================
// STATO APPLICAZIONE
// ==========================================
let state = {
    activeUrl: SHEET_CSV_URL,
    rawTasks: [],
    filteredTasks: [],
    availableTypes: [],
    currentFilter: 'all',     // 'all', '7days', 'thisMonth'
    currentTypeFilter: 'all', // 'all' oppure specifico Tipo (es. 'Lavoro')
    chartType: 'bar',         // 'bar' o 'line'
    chartInstance: null,
    allAccordionsExpanded: true,
    selectedDayOffset: 0      // 0 per Oggi, -1 per Ieri, +1 per Domani, etc.
};

// ==========================================
// ELEMENTI DOM
// ==========================================
const DOM = {
    lastUpdatedBadge: document.getElementById('lastUpdatedBadge'),
    refreshBtn: document.getElementById('refreshBtn'),
    refreshIcon: document.getElementById('refreshIcon'),
    toggleConfigBtn: document.getElementById('toggleConfigBtn'),
    configPanel: document.getElementById('configPanel'),
    csvUrlInput: document.getElementById('csvUrlInput'),
    saveUrlBtn: document.getElementById('saveUrlBtn'),
    useDemoBtn: document.getElementById('useDemoBtn'),
    uploadLocalCsvBtn: document.getElementById('uploadLocalCsvBtn'),
    uploadBannerBtn: document.getElementById('uploadBannerBtn'),
    localFileInput: document.getElementById('localFileInput'),
    errorBanner: document.getElementById('errorBanner'),
    errorTitle: document.getElementById('errorTitle'),
    errorMessage: document.getElementById('errorMessage'),
    retryErrorBtn: document.getElementById('retryErrorBtn'),
    loadDemoFallbackBtn: document.getElementById('loadDemoFallbackBtn'),
    loadingSkeleton: document.getElementById('loadingSkeleton'),
    dashboardContent: document.getElementById('dashboardContent'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    kpiTotalTasks: document.getElementById('kpiTotalTasks'),
    kpiTodayTasks: document.getElementById('kpiTodayTasks'),
    kpiTodaySub: document.getElementById('kpiTodaySub'),
    kpiDailyAvg: document.getElementById('kpiDailyAvg'),
    kpiHighPriority: document.getElementById('kpiHighPriority'),
    kpiHighPriorityCount: document.getElementById('kpiHighPriorityCount'),
    // Primo piano: Oggi & Settimanale
    todayDateLabel: document.getElementById('todayDateLabel'),
    todayCountBadge: document.getElementById('todayCountBadge'),
    todayTaskList: document.getElementById('todayTaskList'),
    prevDayBtn: document.getElementById('prevDayBtn'),
    nextDayBtn: document.getElementById('nextDayBtn'),
    resetTodayBtn: document.getElementById('resetTodayBtn'),
    weeklyRangeLabel: document.getElementById('weeklyRangeLabel'),
    weeklyTotalBadge: document.getElementById('weeklyTotalBadge'),
    weeklyTotalBadgeDesktop: document.getElementById('weeklyTotalBadgeDesktop'),
    weeklyDaysGrid: document.getElementById('weeklyDaysGrid'),
    weeklyViewAccordionBtn: document.getElementById('weeklyViewAccordionBtn'),
    weeklyViewScrollBtn: document.getElementById('weeklyViewScrollBtn'),
    // Chart
    chartCanvas: document.getElementById('productivityChart'),
    chartTypeBar: document.getElementById('chartTypeBar'),
    chartTypeLine: document.getElementById('chartTypeLine'),
    accordionContainer: document.getElementById('accordionContainer'),
    toggleAllAccordionBtn: document.getElementById('toggleAllAccordionBtn'),
    // Auth & Passcode
    authModal: document.getElementById('authModal'),
    authCard: document.getElementById('authCard'),
    authForm: document.getElementById('authForm'),
    authInput: document.getElementById('authInput'),
    authError: document.getElementById('authError'),
    authErrorMsg: document.getElementById('authErrorMsg'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),
    lockSessionBtn: document.getElementById('lockSessionBtn'),
    authStatusBadge: document.getElementById('authStatusBadge')
};

// ==========================================
// COSTANTI & SISTEMA DI AUTORIZZAZIONE 5 ORE
// ==========================================
const AUTH_KEY = 'productivity_dashboard_auth_expiry';
const AUTH_DURATION_MS = 5 * 60 * 60 * 1000; // 5 ore in millisecondi (18.000.000 ms)
const STATIC_PASS_SUFFIX = "0515";

/**
 * Genera i codici di sblocco validi per la data odierna.
 * Esempio: se oggi è il 23 -> "230515".
 * Per giorni a una sola cifra (es. 5 del mese), accetta sia "50515" che "050515".
 */
function getValidPasscodes() {
    const today = new Date();
    const dayNum = today.getDate();
    const dayStrPadded = String(dayNum).padStart(2, '0');
    const dayStrRaw = String(dayNum);

    return [
        `${dayStrPadded}${STATIC_PASS_SUFFIX}`,
        `${dayStrRaw}${STATIC_PASS_SUFFIX}`
    ];
}

/**
 * Controlla se la sessione corrente è ancora autorizzata.
 */
function isSessionAuthorized() {
    const savedExpiry = localStorage.getItem(AUTH_KEY);
    if (!savedExpiry) return false;
    const expiryTime = parseInt(savedExpiry, 10);
    if (isNaN(expiryTime)) return false;
    return Date.now() < expiryTime;
}

/**
 * Formatta il tempo rimanente alla scadenza dell'autorizzazione.
 */
function getRemainingAuthTimeFormatted() {
    const savedExpiry = localStorage.getItem(AUTH_KEY);
    if (!savedExpiry) return null;
    const remainingMs = parseInt(savedExpiry, 10) - Date.now();
    if (remainingMs <= 0) return null;

    const totalMinutes = Math.floor(remainingMs / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
}

/**
 * Aggiorna l'interfaccia utente in base allo stato dell'autorizzazione.
 */
function updateAuthUI() {
    if (!DOM.authModal) return;

    const authorized = isSessionAuthorized();
    
    if (authorized) {
        DOM.authModal.classList.add('hidden');
        const remainingStr = getRemainingAuthTimeFormatted();
        if (DOM.authStatusBadge) {
            DOM.authStatusBadge.textContent = remainingStr ? `Sbloccato (${remainingStr})` : 'Sbloccato';
        }
    } else {
        DOM.authModal.classList.remove('hidden');
        if (DOM.authInput) DOM.authInput.value = '';
        if (DOM.authError) DOM.authError.classList.add('hidden');
        setTimeout(() => {
            if (DOM.authInput) DOM.authInput.focus();
        }, 100);
        if (DOM.authStatusBadge) {
            DOM.authStatusBadge.textContent = 'Bloccato';
        }
    }
}

/**
 * Tenta lo sblocco verificando la password inserita dall'utente.
 */
function handleAuthSubmit() {
    if (!DOM.authInput) return;
    const inputVal = DOM.authInput.value.trim();
    const validCodes = getValidPasscodes();

    if (validCodes.includes(inputVal)) {
        // Password corretta: memorizza scadenza tra 5 ore
        const expiry = Date.now() + AUTH_DURATION_MS;
        localStorage.setItem(AUTH_KEY, expiry.toString());
        
        if (DOM.authError) DOM.authError.classList.add('hidden');
        updateAuthUI();
        
        // Avvia il caricamento iniziale reale dai dati CSV
        if (state.rawTasks.length === 0) {
            showLoading(true);
            fetchAndProcessData(false);
        }
    } else {
        // Password errata: feedback visivo di errore
        if (DOM.authError) DOM.authError.classList.remove('hidden');
        if (DOM.authCard) {
            DOM.authCard.classList.remove('animate-shake');
            void DOM.authCard.offsetWidth; // Forzare il reflow per riavviare l'animazione CSS
            DOM.authCard.classList.add('animate-shake');
        }
        DOM.authInput.select();
    }
}

/**
 * Blocca manualmente la sessione.
 */
function lockSession() {
    localStorage.removeItem(AUTH_KEY);
    updateAuthUI();
}

// ==========================================
// INIZIALIZZAZIONE & EVENT LISTENER
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    DOM.csvUrlInput.value = state.activeUrl;
    initEventListeners();
    
    // Mostra subito l'interfaccia principale e nasconde lo skeleton
    showLoading(false);

    // Verifico subito l'autorizzazione all'avvio
    const authorized = isSessionAuthorized();
    updateAuthUI();

    if (authorized) {
        // Avvia la richiesta in background dei dati
        fetchAndProcessData(false);
    }

    // Monitoraggio periodico per aggiornare badge / gestire la scadenza automatica delle 5h
    setInterval(() => {
        updateAuthUI();
    }, 30000); // Ogni 30 secondi
});

function initEventListeners() {
    if (DOM.uploadLocalCsvBtn) {
        DOM.uploadLocalCsvBtn.addEventListener('click', () => DOM.localFileInput.click());
    }
    if (DOM.uploadBannerBtn) {
        DOM.uploadBannerBtn.addEventListener('click', () => DOM.localFileInput.click());
    }
    if (DOM.localFileInput) {
        DOM.localFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    processCSVText(event.target.result, file.name);
                };
                reader.readAsText(file);
            }
        });
    }

    DOM.refreshBtn.addEventListener('click', () => {
        startRefreshSpin();
        fetchAndProcessData(false);
    });

    DOM.toggleConfigBtn.addEventListener('click', () => {
        DOM.configPanel.classList.toggle('hidden');
    });

    DOM.saveUrlBtn.addEventListener('click', () => {
        const val = DOM.csvUrlInput.value.trim();
        if (val) {
            state.activeUrl = val;
            DOM.csvUrlInput.value = state.activeUrl;
            DOM.configPanel.classList.add('hidden');
            fetchAndProcessData(false);
        }
    });

    DOM.useDemoBtn.addEventListener('click', () => {
        DOM.configPanel.classList.add('hidden');
        processCSVText(DEMO_CSV_DATA, "Dati Demo");
    });

    DOM.retryErrorBtn.addEventListener('click', () => fetchAndProcessData(false));
    DOM.loadDemoFallbackBtn.addEventListener('click', () => processCSVText(DEMO_CSV_DATA, "Dati Demo"));

    DOM.filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const filter = e.target.getAttribute('data-filter');
            setFilter(filter);
        });
    });

    DOM.chartTypeBar.addEventListener('click', () => setChartType('bar'));
    DOM.chartTypeLine.addEventListener('click', () => setChartType('line'));
    DOM.toggleAllAccordionBtn.addEventListener('click', toggleAllAccordions);

    // Navigazione giorno nella card "Task Sviluppati Oggi"
    if (DOM.prevDayBtn) {
        DOM.prevDayBtn.addEventListener('click', () => {
            state.selectedDayOffset -= 1;
            renderTodaySection();
        });
    }
    if (DOM.nextDayBtn) {
        DOM.nextDayBtn.addEventListener('click', () => {
            state.selectedDayOffset += 1;
            renderTodaySection();
        });
    }
    if (DOM.resetTodayBtn) {
        DOM.resetTodayBtn.addEventListener('click', () => {
            state.selectedDayOffset = 0;
            renderTodaySection();
        });
    }

    // Toggle modalità vista settimanale su mobile
    if (DOM.weeklyViewAccordionBtn && DOM.weeklyViewScrollBtn && DOM.weeklyDaysGrid) {
        DOM.weeklyViewAccordionBtn.addEventListener('click', () => {
            DOM.weeklyDaysGrid.classList.remove('kanban-mobile-scroll', 'no-scrollbar');
            DOM.weeklyDaysGrid.classList.add('mobile-accordion-mode');
            DOM.weeklyViewAccordionBtn.classList.add('bg-purple-600', 'text-white', 'shadow');
            DOM.weeklyViewAccordionBtn.classList.remove('text-slate-400');
            DOM.weeklyViewScrollBtn.classList.remove('bg-purple-600', 'text-white', 'shadow');
            DOM.weeklyViewScrollBtn.classList.add('text-slate-400');
        });

        DOM.weeklyViewScrollBtn.addEventListener('click', () => {
            DOM.weeklyDaysGrid.classList.remove('mobile-accordion-mode');
            DOM.weeklyDaysGrid.classList.add('kanban-mobile-scroll', 'no-scrollbar');
            DOM.weeklyViewScrollBtn.classList.add('bg-purple-600', 'text-white', 'shadow');
            DOM.weeklyViewScrollBtn.classList.remove('text-slate-400');
            DOM.weeklyViewAccordionBtn.classList.remove('bg-purple-600', 'text-white', 'shadow');
            DOM.weeklyViewAccordionBtn.classList.add('text-slate-400');
        });
    }

    // Event Listener Autorizzazione & Blocco Sessione
    if (DOM.authForm) {
        DOM.authForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleAuthSubmit();
        });
    }

    if (DOM.lockSessionBtn) {
        DOM.lockSessionBtn.addEventListener('click', () => {
            if (isSessionAuthorized()) {
                if (confirm("Vuoi bloccare la sessione corrente?")) {
                    lockSession();
                }
            } else {
                updateAuthUI();
            }
        });
    }
}

function startRefreshSpin() {
    DOM.refreshIcon.classList.add('animate-spin');
}

function stopRefreshSpin() {
    DOM.refreshIcon.classList.remove('animate-spin');
}

// ==========================================
// FETCHING E PARSING DATI (NON-BLOCKING)
// ==========================================
async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, {
            ...options,
            redirect: 'follow',
            signal: controller.signal
        });
        clearTimeout(id);
        return response;
    } catch (err) {
        clearTimeout(id);
        throw err;
    }
}

async function fetchAndProcessData(isBackground = false) {
    startRefreshSpin();

    const sheetId = extractGoogleSheetId(state.activeUrl) || '1RMrxnjeAUikUXmAM8hNcrIaiFHcYgl8UC1pDlMTR_0o';
    
    // Ordine di chiamata ottimizzato per Mobile (iOS Safari / Netlify Functions proxy)
    const fetchAttempts = [
        `/.netlify/functions/get-csv?id=${sheetId}`,
        `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`,
        `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`)}`,
        state.activeUrl
    ];

    let csvText = null;
    let successfulUrl = "";

    try {
        for (const url of fetchAttempts) {
            try {
                console.log("Tentativo fetch da URL:", url);
                const response = await fetchWithTimeout(url, { cache: 'no-cache' }, 2500);
                if (response.ok) {
                    const text = await response.text();
                    if (text && text.trim().length > 0 && !text.includes('<!DOCTYPE html>') && !text.includes('google-site-verification')) {
                        csvText = text;
                        successfulUrl = url;
                        console.log("Fetch riuscita da:", url);
                        break;
                    }
                }
            } catch (err) {
                console.warn("Fetch fallita per:", url, err);
            }
        }
    } catch (e) {
        console.error("Fetch error:", e);
    } finally {
        stopRefreshSpin();
    }

    if (csvText) {
        processCSVText(csvText, "Google Fogli / CSV");
    } else {
        showError(
            "Impossibile accedere in remoto a Google Fogli", 
            "Verifica la connessione o l'URL del foglio Google."
        );
    }
    
    // Garantisce AL 100% l'uscita dallo stato di attesa
    showLoading(false);
}

function processCSVText(csvText, sourceName = "") {
    hideError();

    // Rileva automaticamente se il separatore è ';' o ',' o tab
    let delimiter = "";
    if (csvText.includes(';')) delimiter = ";";
    else if (csvText.includes(',')) delimiter = ",";

    Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        delimitersToGuess: [';', ',', '\t'],
        ...(delimiter ? { delimiter } : {}),
        transformHeader: header => header.trim().replace(/^"|"$/g, '').replace(/^\uFEFF/, ''),
        complete: function(results) {
            if (results.errors && results.errors.length > 0 && results.data.length === 0) {
                showError("Errore nel parsing del CSV", "Formato del file CSV di Google Fogli non valido.");
                showLoading(false);
                return;
            }

            state.rawTasks = results.data
                .map((row, index) => {
                    if (!row || typeof row !== 'object') return null;

                    let title = "";
                    let priorityRaw = "";
                    let dateRaw = "";
                    let typeRaw = "";

                    const keys = Object.keys(row);
                    if (keys.length === 0) return null;

                    // 1. Mappatura diretta per nome header (Data, Titolo, Priorita, Tipo)
                    keys.forEach(k => {
                        const cleanK = k.trim().toLowerCase().replace(/^"|"$/g, '').replace(/^\uFEFF/, '');
                        const val = row[k];
                        if (val === undefined || val === null || String(val).trim() === '') return;

                        if (cleanK.includes('titolo') || cleanK.includes('task') || cleanK.includes('title') || cleanK.includes('nome')) {
                            title = val;
                        } else if (cleanK.includes('priorit') || cleanK.includes('priority')) {
                            priorityRaw = val;
                        } else if (cleanK.includes('data') || cleanK.includes('date') || cleanK.includes('completat') || cleanK.includes('giorno')) {
                            dateRaw = val;
                        } else if (cleanK.includes('tipo') || cleanK.includes('type') || cleanK.includes('categoria')) {
                            typeRaw = val;
                        }
                    });

                    // 2. Mappatura di riserva positional basata sugli indici se i campi principali mancavano
                    // Posizionale Schema A (AGENTS.md): Col 0 = Data, Col 1 = Titolo, Col 2 = Priorità, Col 3 = Tipo
                    // Posizionale Schema B (sample.csv): Col 0 = Titolo, Col 1 = Priorità, Col 2 = Data, Col 3 = Tipo
                    if (!title || !dateRaw) {
                        const val0 = row[keys[0]];
                        const val1 = row[keys[1]];
                        const val2 = row[keys[2]];
                        const val3 = row[keys[3]];

                        // Se val0 assomiglia a una data (es. 2026-07-24 o 24/07/2026) -> Schema A
                        const val0IsDate = val0 && /^\d{4}[-\/\.]\d{1,2}[-\/\.]\d{1,2}|^\d{1,2}[-\/\.]\d{1,2}[-\/\.]\d{4}/.test(String(val0).trim());
                        if (val0IsDate) {
                            if (!dateRaw && val0 !== undefined) dateRaw = val0;
                            if (!title && val1 !== undefined) title = val1;
                            if (!priorityRaw && val2 !== undefined) priorityRaw = val2;
                            if (!typeRaw && val3 !== undefined) typeRaw = val3;
                        } else {
                            // Schema B
                            if (!title && val0 !== undefined) title = val0;
                            if (!priorityRaw && val1 !== undefined) priorityRaw = val1;
                            if (!dateRaw && val2 !== undefined) dateRaw = val2;
                            if (!typeRaw && val3 !== undefined) typeRaw = val3;
                        }
                    }

                    const cleanedTitle = String(title || "").trim().replace(/^"|"$/g, '');
                    const cleanedDate = normalizeDateString(String(dateRaw || '').trim());
                    const cleanedPriority = String(priorityRaw || '').trim().replace(/^"|"$/g, '');
                    const cleanedType = String(typeRaw || 'Generale').trim().replace(/^"|"$/g, '');

                    if (!cleanedTitle || cleanedTitle.toLowerCase() === 'titolo') return null;

                    return {
                        title: cleanedTitle,
                        date: cleanedDate,
                        priority: normalizePriority(cleanedPriority),
                        type: cleanedType || 'Generale'
                    };
                })
                .filter(Boolean);

            console.log("Dati grezzi parsing PapaParse:", results.data);
            console.log("Task estrazione finale:", state.rawTasks);

            // Estrai tutti i "Tipi" unici disponibili
            const typesSet = new Set(state.rawTasks.map(t => t.type).filter(Boolean));
            state.availableTypes = Array.from(typesSet);
            buildTypeFilterUI();

            const now = new Date();
            const timeStr = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            DOM.lastUpdatedBadge.textContent = `Ultimo aggiornamento: ${timeStr} ${sourceName ? `(${sourceName})` : ''}`;

            applyFilterAndRender();
            showLoading(false);
        },
        error: function(err) {
            showError("Errore parsing CSV Google Fogli", err.message);
            showLoading(false);
        }
    });
}

function normalizeDateString(dateStr) {
    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    if (!dateStr) return todayLocal;
    let clean = String(dateStr).trim().replace(/^"|"$/g, '').replace(/^\uFEFF/, '');

    // Isola la porzione data rimuovendo l'orario (es. ", 11:55", " 11:55:00", "T11:55:00")
    if (clean.includes(',')) {
        clean = clean.split(',')[0].trim();
    }
    if (clean.includes('T')) {
        clean = clean.split('T')[0].trim();
    }
    // Rimuove orario se accodato con uno spazio (es. "24/07/2026 11:55:00" o "2026-07-24 18:46")
    clean = clean.replace(/\s+\d{1,2}:\d{2}(:\d{2})?.*$/, '').trim();

    // Formato YYYY-MM-DD o YYYY/MM/DD o YYYY.MM.DD
    const ymdMatch = clean.match(/^(\d{4})[-\/\.](\d{1,2})[-\/\.](\d{1,2})/);
    if (ymdMatch) {
        const year = ymdMatch[1];
        const month = ymdMatch[2].padStart(2, '0');
        const day = ymdMatch[3].padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // Formato DD/MM/YYYY o DD-MM-YYYY o D/M/YYYY
    const ddmmyyyyMatch = clean.match(/^(\d{1,2})[-\/\.](\d{1,2})[-\/\.](\d{4})/);
    if (ddmmyyyyMatch) {
        const day = ddmmyyyyMatch[1].padStart(2, '0');
        const month = ddmmyyyyMatch[2].padStart(2, '0');
        const year = ddmmyyyyMatch[3];
        return `${year}-${month}-${day}`;
    }

    // Formato DD MMM YYYY (es. "24 lug 2026" o "24 luglio 2026")
    const months = {
        'gen': '01', 'feb': '02', 'mar': '03', 'apr': '04', 'mag': '05', 'giu': '06',
        'lug': '07', 'ago': '08', 'set': '09', 'ott': '10', 'nov': '11', 'dic': '12',
        'jan': '01', 'may': '05', 'jun': '06', 'jul': '07', 'aug': '08', 'sep': '09', 'oct': '10', 'dec': '12'
    };

    const itaMatch = clean.match(/(\d{1,2})\s+([a-zA-Z]{3,10})\s+(\d{4})/);
    if (itaMatch) {
        const day = itaMatch[1].padStart(2, '0');
        const monthKey = itaMatch[2].toLowerCase().substring(0, 3);
        const month = months[monthKey] || '01';
        const year = itaMatch[3];
        return `${year}-${month}-${day}`;
    }

    try {
        const parsed = new Date(clean);
        if (!isNaN(parsed.getTime())) {
            return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        }
    } catch (e) {}

    return todayLocal;
}

function normalizePriority(p) {
    if (!p) return 'Bassa';
    const lower = p.toLowerCase();
    if (lower.includes('alt') || lower.includes('high')) return 'Alta';
    if (lower.includes('med') || lower.includes('intermedi')) return 'Media';
    return 'Bassa';
}

function buildTypeFilterUI() {
    const container = document.getElementById('typeFilterGroup');
    if (!container) return;

    container.innerHTML = `
        <button data-type="all" class="type-filter-btn px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${state.currentTypeFilter === 'all' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'} shrink-0">
            Tutti
        </button>
        ${state.availableTypes.map(type => `
            <button data-type="${escapeHtml(type)}" class="type-filter-btn px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${state.currentTypeFilter === type ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'} shrink-0">
                ${escapeHtml(type)}
            </button>
        `).join('')}
    `;

    container.querySelectorAll('.type-filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const selectedType = e.target.getAttribute('data-type');
            state.currentTypeFilter = selectedType;
            buildTypeFilterUI();
            applyFilterAndRender();
        });
    });
}

// ==========================================
// FILTRAGGIO & RE-RENDER
// ==========================================
function setFilter(filterType) {
    state.currentFilter = filterType;
    DOM.filterBtns.forEach(btn => {
        if (btn.getAttribute('data-filter') === filterType) {
            btn.classList.add('bg-indigo-600', 'text-white', 'shadow');
            btn.classList.remove('text-slate-400');
        } else {
            btn.classList.remove('bg-indigo-600', 'text-white', 'shadow');
            btn.classList.add('text-slate-400');
        }
    });
    applyFilterAndRender();
}

function applyFilterAndRender() {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    state.filteredTasks = state.rawTasks.filter(task => {
        // Filtro per Tipo
        if (state.currentTypeFilter !== 'all' && task.type !== state.currentTypeFilter) {
            return false;
        }

        // Filtro Temporale
        if (state.currentFilter === 'all') return true;

        const [y, m, d] = task.date.split('-').map(Number);
        if (!y || !m || !d) return true;
        const taskDate = new Date(y, m - 1, d);

        if (state.currentFilter === '7days') {
            const diffTime = today - taskDate;
            const diffDays = diffTime / (1000 * 60 * 60 * 24);
            return diffDays >= 0 && diffDays <= 8;
        }

        if (state.currentFilter === 'thisMonth') {
            return taskDate.getMonth() === today.getMonth() && taskDate.getFullYear() === today.getFullYear();
        }

        return true;
    });

    renderKPIs();
    renderTodaySection();
    renderWeeklySection();
    renderChart();
    renderAccordionFeed();
}

// ==========================================
// RENDERING SEZIONI IN PRIMO PIANO (OGGI & SETTIMANALE)
// ==========================================
function renderTodaySection() {
    if (!DOM.todayTaskList) return;

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + state.selectedDayOffset);

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const targetStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;

    // Aggiorna label data e gestisci visibilità pulsante "Oggi"
    if (state.selectedDayOffset === 0) {
        DOM.todayDateLabel.textContent = `Oggi (${formatDateLabel(targetStr)})`;
        if (DOM.resetTodayBtn) DOM.resetTodayBtn.classList.add('hidden');
    } else if (state.selectedDayOffset === -1) {
        DOM.todayDateLabel.textContent = `Ieri (${formatDateLabel(targetStr)})`;
        if (DOM.resetTodayBtn) DOM.resetTodayBtn.classList.remove('hidden');
    } else if (state.selectedDayOffset === 1) {
        DOM.todayDateLabel.textContent = `Domani (${formatDateLabel(targetStr)})`;
        if (DOM.resetTodayBtn) DOM.resetTodayBtn.classList.remove('hidden');
    } else {
        DOM.todayDateLabel.textContent = formatDateFull(targetStr);
        if (DOM.resetTodayBtn) DOM.resetTodayBtn.classList.remove('hidden');
    }

    // Cerca task completati nel giorno selezionato
    const dayTasks = state.filteredTasks.filter(t => t.date === targetStr);
    DOM.todayCountBadge.textContent = `${dayTasks.length} Task`;

    if (dayTasks.length === 0) {
        DOM.todayTaskList.innerHTML = `
            <div class="col-span-full p-4 rounded-xl bg-slate-900/60 border border-dashed border-slate-800/80 text-center">
                <p class="text-xs text-slate-400 font-medium">
                    ☕ Nessun task completato il ${targetStr}.
                </p>
            </div>
        `;
        return;
    }

    DOM.todayTaskList.innerHTML = dayTasks.map(t => `
        <div class="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 hover:border-emerald-500/60 transition-all flex items-center justify-between gap-3 shadow-sm">
            <div class="flex items-center gap-2.5 overflow-hidden">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 ${state.selectedDayOffset === 0 ? 'animate-pulse' : ''}"></span>
                <span class="text-xs font-bold text-white truncate">${escapeHtml(t.title)}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                ${getTypeBadge(t.type)}
                ${getPriorityBadge(t.priority)}
            </div>
        </div>
    `).join('');
}

function renderWeeklySection() {
    if (!DOM.weeklyDaysGrid) return;

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // Genera l'intervallo di 7 giorni: da 4 giorni fa a 2 giorni futuri
    const startDate = new Date(now);
    startDate.setDate(now.getDate() - 4);

    const endDate = new Date(now);
    endDate.setDate(now.getDate() + 2);

    const startStr = startDate.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    const endStr = endDate.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    DOM.weeklyRangeLabel.textContent = `Vista Settimanale (${startStr} - ${endStr})`;

    const weekDays = [];
    let weeklyTotal = 0;

    for (let i = 0; i < 7; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        
        const dayTasks = state.filteredTasks.filter(t => t.date === isoDate);
        const count = dayTasks.length;
        weeklyTotal += count;

        const dayName = d.toLocaleDateString('it-IT', { weekday: 'short' }).substring(0, 3);
        const dayNumber = d.getDate();
        const monthName = d.toLocaleDateString('it-IT', { month: 'short' });
        const isToday = isoDate === todayStr;

        weekDays.push({
            date: isoDate,
            dayName: dayName.toUpperCase(),
            dayNumber,
            monthName,
            tasks: dayTasks,
            count,
            isToday
        });
    }

    if (DOM.weeklyTotalBadge) DOM.weeklyTotalBadge.textContent = `${weeklyTotal} Task`;
    if (DOM.weeklyTotalBadgeDesktop) DOM.weeklyTotalBadgeDesktop.textContent = `${weeklyTotal} Task Settimana`;

    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + state.selectedDayOffset);
    const selectedIsoDate = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;

    DOM.weeklyDaysGrid.innerHTML = weekDays.map(w => {
        const isSelected = w.date === selectedIsoDate;

        let containerBorder = 'border-slate-800/80 bg-slate-900/30 hover:border-slate-700 cursor-pointer';
        if (isSelected) {
            containerBorder = 'border-indigo-500/80 bg-slate-900/95 shadow-lg shadow-indigo-500/20 ring-2 ring-indigo-500/50 cursor-pointer';
        } else if (w.isToday) {
            containerBorder = 'border-emerald-500/50 bg-slate-900/90 shadow-md shadow-emerald-500/10 ring-1 ring-emerald-500/30 hover:border-emerald-400 cursor-pointer';
        } else if (w.count > 0) {
            containerBorder = 'border-purple-500/30 bg-slate-900/60 hover:border-purple-400/50 cursor-pointer';
        }

        let headerBg = 'bg-slate-800/40 text-slate-400 border-b border-slate-800/60';
        if (isSelected) {
            headerBg = 'bg-indigo-600/30 text-indigo-200 border-b border-indigo-500/40';
        } else if (w.isToday) {
            headerBg = 'bg-emerald-500/20 text-emerald-300 border-b border-emerald-500/30';
        } else if (w.count > 0) {
            headerBg = 'bg-purple-500/20 text-purple-300 border-b border-purple-500/30';
        }

        return `
            <!-- Colonna/Card Giorno -->
            <div data-day-date="${w.date}" ${w.isToday ? 'id="weeklyTodayCard"' : ''} class="weekly-day-card flex flex-col rounded-xl sm:rounded-2xl border ${containerBorder} overflow-hidden min-w-[150px] sm:min-w-0 transition-all shrink-0 active:scale-[0.98]">
                
                <!-- Header Giorno (cliccabile per selezionare) -->
                <div class="weekly-day-header p-2.5 sm:p-3 ${headerBg} flex items-center justify-between relative cursor-pointer select-none">
                    <div class="flex flex-col gap-0.5 items-start">
                        ${w.isToday ? '<span class="px-1.5 py-0.5 bg-emerald-500 text-[9px] font-extrabold text-slate-950 rounded-md mb-0.5">OGGI</span>' : (isSelected ? '<span class="px-1.5 py-0.5 bg-indigo-500 text-[9px] font-extrabold text-white rounded-md mb-0.5">SELEZIONATO</span>' : '')}
                        <div class="flex items-center gap-1.5">
                            <span class="text-xs font-extrabold tracking-wider">${w.dayName}</span>
                            <span class="text-xs font-bold opacity-75">${w.dayNumber} ${w.monthName}</span>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-950/60 shrink-0">
                            ${w.count}
                        </span>
                    </div>
                </div>

                <!-- Lista Task per questo giorno (Scrollabile liberamente) -->
                <div class="p-1.5 space-y-1 flex-1 max-h-56 sm:max-h-72 overflow-y-auto">
                    ${w.count === 0 ? `
                        <div class="weekly-day-header py-3 sm:py-6 text-center border border-dashed border-slate-800/60 rounded-lg cursor-pointer">
                            <span class="text-[11px] text-slate-500 font-medium">Nessun task</span>
                        </div>
                    ` : w.tasks.map(t => `
                        <div class="p-1.5 rounded-lg bg-slate-950/70 border border-slate-800/90 hover:border-indigo-500/40 transition-all space-y-1 shadow-sm">
                            <div class="text-[11px] font-semibold text-slate-200 leading-snug line-clamp-2">
                                ${escapeHtml(t.title)}
                            </div>
                            <div class="flex items-center justify-between pt-0.5 gap-1 flex-wrap">
                                ${getTypeBadge(t.type, true)}
                                ${getPriorityBadge(t.priority, true)}
                            </div>
                        </div>
                    `).join('')}
                </div>

            </div>
        `;
    }).join('');

    // Aggiunta Event Listener per selezione al click sull'header del giorno o spazi vuoti
    DOM.weeklyDaysGrid.querySelectorAll('.weekly-day-card').forEach(card => {
        card.addEventListener('click', (e) => {
            const clickedDateStr = card.getAttribute('data-day-date');
            if (!clickedDateStr) return;

            const [y, m, d] = clickedDateStr.split('-').map(Number);
            const clickedDate = new Date(y, m - 1, d);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            clickedDate.setHours(0, 0, 0, 0);

            const diffTime = clickedDate - today;
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

            // Se cambia il giorno selezionato
            if (state.selectedDayOffset !== diffDays) {
                state.selectedDayOffset = diffDays;
                renderTodaySection();
                renderWeeklySection();
            }
        });
    });

    // Scroll automatico all'elemento di Oggi o selezionato nel contenitore scrollabile
    setTimeout(() => {
        const todayCard = document.getElementById('weeklyTodayCard');
        if (todayCard && DOM.weeklyDaysGrid) {
            todayCard.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
        }
    }, 100);
}

// ==========================================
// RENDERING KPI TOP CARDS
// ==========================================
function renderKPIs() {
    const total = state.filteredTasks.length;
    DOM.kpiTotalTasks.textContent = total;

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const todayTasks = state.filteredTasks.filter(t => t.date === todayStr);
    DOM.kpiTodayTasks.textContent = todayTasks.length;
    DOM.kpiTodaySub.textContent = `Data: ${todayStr}`;

    const uniqueDates = new Set(state.filteredTasks.map(t => t.date));
    const activeDaysCount = uniqueDates.size || 1;
    const avg = (total / activeDaysCount).toFixed(1);
    DOM.kpiDailyAvg.textContent = avg;

    const highPriorityCount = state.filteredTasks.filter(t => t.priority === 'Alta').length;
    const highPriorityPct = total > 0 ? Math.round((highPriorityCount / total) * 100) : 0;
    DOM.kpiHighPriority.textContent = `${highPriorityPct}%`;
    DOM.kpiHighPriorityCount.textContent = `${highPriorityCount} su ${total} task`;
}

// ==========================================
// RENDERING GRAFICO (CHART.JS)
// ==========================================
function setChartType(type) {
    state.chartType = type;
    if (type === 'bar') {
        DOM.chartTypeBar.classList.add('bg-indigo-600', 'text-white', 'shadow');
        DOM.chartTypeBar.classList.remove('text-slate-400');
        DOM.chartTypeLine.classList.remove('bg-indigo-600', 'text-white', 'shadow');
        DOM.chartTypeLine.classList.add('text-slate-400');
    } else {
        DOM.chartTypeLine.classList.add('bg-indigo-600', 'text-white', 'shadow');
        DOM.chartTypeLine.classList.remove('text-slate-400');
        DOM.chartTypeBar.classList.remove('bg-indigo-600', 'text-white', 'shadow');
        DOM.chartTypeBar.classList.add('text-slate-400');
    }
    renderChart();
}

function renderChart() {
    if (!DOM.chartCanvas) return;

    const countsByDate = {};
    state.filteredTasks.forEach(task => {
        countsByDate[task.date] = (countsByDate[task.date] || 0) + 1;
    });

    const sortedDates = Object.keys(countsByDate).sort((a, b) => new Date(a) - new Date(b));
    const chartLabels = sortedDates.map(d => formatDateLabel(d));
    const chartData = sortedDates.map(d => countsByDate[d]);

    if (state.chartInstance) {
        state.chartInstance.destroy();
    }

    const ctx = DOM.chartCanvas.getContext('2d');
    
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0.02)');

    state.chartInstance = new Chart(ctx, {
        type: state.chartType,
        data: {
            labels: chartLabels,
            datasets: [{
                label: 'Task Completati',
                data: chartData,
                backgroundColor: state.chartType === 'bar' ? 'rgba(99, 102, 241, 0.75)' : gradient,
                borderColor: '#6366f1',
                borderWidth: 2,
                borderRadius: state.chartType === 'bar' ? 6 : 0,
                fill: state.chartType === 'line',
                tension: 0.35,
                pointBackgroundColor: '#818cf8',
                pointBorderColor: '#090d16',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: {
                    top: 8,
                    bottom: 0,
                    left: 0,
                    right: 4
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#f8fafc',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 10,
                    displayColors: false,
                    callbacks: {
                        label: function(context) {
                            return `Task completati: ${context.parsed.y}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.04)' },
                    ticks: { color: '#94a3b8', font: { size: 10 } }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { 
                        color: '#94a3b8', 
                        font: { size: 10 },
                        stepSize: 1,
                        precision: 0
                    }
                }
            }
        }
    });
}

function formatDateLabel(dateStr) {
    try {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            const [y, m, d] = dateStr.split('-').map(Number);
            const localDate = new Date(y, m - 1, d);
            return localDate.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
        }
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    } catch {
        return dateStr;
    }
}

// ==========================================
// RENDERING FEED ACCORDION PER GIORNO
// ==========================================
function renderAccordionFeed() {
    DOM.accordionContainer.innerHTML = '';

    if (state.filteredTasks.length === 0) {
        DOM.accordionContainer.innerHTML = `
            <div class="glass-card p-8 rounded-2xl text-center text-slate-400">
                <svg class="w-12 h-12 mx-auto text-slate-600 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"></path>
                </svg>
                <p class="text-sm font-semibold">Nessun task trovato per l'intervallo selezionato.</p>
            </div>
        `;
        return;
    }

    const grouped = {};
    state.filteredTasks.forEach(task => {
        if (!grouped[task.date]) grouped[task.date] = [];
        grouped[task.date].push(task);
    });

    const sortedDatesDesc = Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a));

    sortedDatesDesc.forEach((dateStr, index) => {
        const tasks = grouped[dateStr];
        const dayCard = document.createElement('div');
        dayCard.className = 'glass-card rounded-2xl overflow-hidden transition-all duration-200';

        const formattedDate = formatDateFull(dateStr);

        dayCard.innerHTML = `
            <button class="accordion-header w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-800/40 transition-colors" data-index="${index}">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold text-xs border border-indigo-500/20">
                        ${tasks.length}
                    </div>
                    <div>
                        <div class="text-sm font-bold text-white">${formattedDate}</div>
                        <div class="text-[11px] text-slate-400">${tasks.length} ${tasks.length === 1 ? 'task completato' : 'task completati'}</div>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <span class="text-xs text-slate-400 font-medium hidden sm:inline-block">Dettagli</span>
                    <svg class="accordion-arrow w-5 h-5 text-slate-400 transition-transform duration-300 transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                    </svg>
                </div>
            </button>

            <div class="accordion-content open">
                <div class="accordion-inner px-5 pb-4 pt-1 border-t border-slate-800/60 divide-y divide-slate-800/40">
                    ${tasks.map(t => `
                        <div class="py-2.5 flex items-center justify-between gap-4">
                            <div class="flex items-center gap-3 overflow-hidden">
                                <span class="w-2 h-2 rounded-full bg-indigo-400 shrink-0"></span>
                                <span class="text-xs font-medium text-slate-200 truncate">${escapeHtml(t.title)}</span>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                ${getTypeBadge(t.type)}
                                ${getPriorityBadge(t.priority)}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        DOM.accordionContainer.appendChild(dayCard);
    });

    document.querySelectorAll('.accordion-header').forEach(header => {
        header.addEventListener('click', () => {
            const card = header.parentElement;
            const content = card.querySelector('.accordion-content');
            const arrow = card.querySelector('.accordion-arrow');

            const isOpen = content.classList.contains('open');
            if (isOpen) {
                content.classList.remove('open');
                arrow.classList.remove('rotate-180');
            } else {
                content.classList.add('open');
                arrow.classList.add('rotate-180');
            }
        });
    });
}

function toggleAllAccordions() {
    state.allAccordionsExpanded = !state.allAccordionsExpanded;
    const contents = document.querySelectorAll('.accordion-content');
    const arrows = document.querySelectorAll('.accordion-arrow');

    contents.forEach(c => {
        if (state.allAccordionsExpanded) c.classList.add('open');
        else c.classList.remove('open');
    });

    arrows.forEach(a => {
        if (state.allAccordionsExpanded) a.classList.add('rotate-180');
        else a.classList.remove('rotate-180');
    });

    DOM.toggleAllAccordionBtn.textContent = state.allAccordionsExpanded ? 'Comprimi Tutti' : 'Espandi Tutti';
}

function getPriorityBadge(priority, isCompact = false) {
    const py = isCompact ? "py-0.5 px-1.5 text-[9px]" : "px-2.5 py-1 text-[10px] sm:text-[11px]";
    if (priority === 'Alta') {
        return `<span class="${py} rounded-md font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0 shadow-xs">Alta</span>`;
    }
    if (priority === 'Media') {
        return `<span class="${py} rounded-md font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0 shadow-xs">Media</span>`;
    }
    return `<span class="${py} rounded-md font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0 shadow-xs">Bassa</span>`;
}

function getTypeBadge(type, isCompact = false) {
    if (!type) return '';
    const cleanType = String(type).trim();
    const lower = cleanType.toLowerCase();
    
    let colorClasses = "bg-purple-500/20 text-purple-300 border-purple-500/30";
    if (lower.includes('lav') || lower.includes('work') || lower.includes('progett')) {
        colorClasses = "bg-indigo-500/20 text-indigo-300 border-indigo-500/30";
    } else if (lower.includes('pers') || lower.includes('life') || lower.includes('casa')) {
        colorClasses = "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
    } else if (lower.includes('manut') || lower.includes('bug') || lower.includes('devops')) {
        colorClasses = "bg-amber-500/20 text-amber-300 border-amber-500/30";
    } else if (lower.includes('studio') || lower.includes('formaz') || lower.includes('learn')) {
        colorClasses = "bg-sky-500/20 text-sky-300 border-sky-500/30";
    } else if (lower.includes('desig') || lower.includes('ui') || lower.includes('ux')) {
        colorClasses = "bg-pink-500/20 text-pink-300 border-pink-500/30";
    }

    const badgeStyle = isCompact ? "px-1.5 py-0.5 text-[8px]" : "px-2 py-0.5 text-[9px] sm:text-[10px]";
    return `<span class="${badgeStyle} rounded-md font-bold ${colorClasses} border shrink-0 uppercase tracking-wider shadow-xs truncate max-w-[80px]">${escapeHtml(cleanType)}</span>`;
}

function formatDateFull(dateStr) {
    try {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            const [y, m, d] = dateStr.split('-').map(Number);
            const localDate = new Date(y, m - 1, d);
            return localDate.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        }
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
        return dateStr;
    }
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showLoading(isLoading) {
    if (isLoading) {
        DOM.loadingSkeleton.classList.remove('hidden');
        DOM.dashboardContent.classList.add('hidden');
    } else {
        DOM.loadingSkeleton.classList.add('hidden');
        DOM.dashboardContent.classList.remove('hidden');
    }
}

function showError(title, msg) {
    DOM.errorTitle.textContent = title;
    DOM.errorMessage.textContent = msg;
    DOM.errorBanner.classList.remove('hidden');
}

function hideError() {
    DOM.errorBanner.classList.add('hidden');
}
