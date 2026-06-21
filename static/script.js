// State Management
let allUpdates = [];
let filteredUpdates = [];
let activeFilter = 'all';
let searchQuery = '';
let sortOrder = 'newest';
let lastSyncTime = null;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIconSun = document.getElementById('theme-icon-sun');
const themeIconMoon = document.getElementById('theme-icon-moon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filterPillsContainer = document.getElementById('filter-pills');
const sortSelect = document.getElementById('sort-select');

// States
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');
const timelineContainer = document.getElementById('timeline-container');

// Stats
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statBreaking = document.getElementById('stat-breaking');
const statLastSync = document.getElementById('stat-last-sync');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalBadge = document.getElementById('modal-badge');
const modalDate = document.getElementById('modal-date');
const modalSnippet = document.getElementById('modal-snippet');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const tweetSubmitBtn = document.getElementById('tweet-submit-btn');

// Toast Element
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize the Application
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleaseNotes(false);
    
    // Event Listeners
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    themeToggleBtn.addEventListener('click', toggleTheme);
    
    // Search inputs
    searchInput.addEventListener('input', handleSearchInput);
    clearSearchBtn.addEventListener('click', clearSearch);
    
    // Filters and sorting
    filterPillsContainer.addEventListener('click', handleFilterClick);
    sortSelect.addEventListener('change', handleSortChange);
    
    // Modal
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetTextarea.addEventListener('input', updateCharCount);
    tweetSubmitBtn.addEventListener('click', submitTweet);
    
    // Close modal when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });
});

// Fetch Release Notes from API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    setRefreshLoadingState(true);
    
    const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || `HTTP error! Status: ${response.status}`);
        }
        
        const result = await response.json();
        allUpdates = result.data || [];
        lastSyncTime = new Date(result.cached_at * 1000);
        
        // Update stats dashboard
        updateStats();
        
        // Apply filter/sort & render
        applyFiltersAndRender();
        showErrorState(false);
    } catch (error) {
        console.error("Fetch failed:", error);
        errorMessage.textContent = error.message || "Could not connect to the server. Please check if the backend is running.";
        showErrorState(true);
        showToast(error.message || "Failed to fetch updates", true);
    } finally {
        showLoading(false);
        setRefreshLoadingState(false);
    }
}

// Stats Calculation
function updateStats() {
    statTotal.textContent = allUpdates.length;
    
    const features = allUpdates.filter(u => u.type.toLowerCase() === 'feature').length;
    statFeatures.textContent = features;
    
    const breakingOrChange = allUpdates.filter(u => {
        const t = u.type.toLowerCase();
        return t === 'breaking' || t === 'change';
    }).length;
    statBreaking.textContent = breakingOrChange;
    
    if (lastSyncTime) {
        const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit' };
        statLastSync.textContent = lastSyncTime.toLocaleTimeString(undefined, timeOptions);
    }
}

// Search and Filter Handlers
function handleSearchInput(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    if (searchQuery.length > 0) {
        clearSearchBtn.classList.remove('hidden');
    } else {
        clearSearchBtn.classList.add('hidden');
    }
    applyFiltersAndRender();
}

function clearSearch() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    applyFiltersAndRender();
}

function handleFilterClick(e) {
    if (!e.target.classList.contains('pill')) return;
    
    // Remove active from all pills
    document.querySelectorAll('#filter-pills .pill').forEach(pill => {
        pill.classList.remove('active');
    });
    
    // Add active to clicked pill
    e.target.classList.add('active');
    activeFilter = e.target.getAttribute('data-type');
    
    applyFiltersAndRender();
}

function handleSortChange(e) {
    sortOrder = e.target.value;
    applyFiltersAndRender();
}

// Apply Filters, Sort, and Render UI
function applyFiltersAndRender() {
    // 1. Filter by Type
    filteredUpdates = allUpdates;
    if (activeFilter !== 'all') {
        filteredUpdates = filteredUpdates.filter(item => 
            item.type.toLowerCase() === activeFilter.toLowerCase()
        );
    }
    
    // 2. Filter by Search Query
    if (searchQuery) {
        filteredUpdates = filteredUpdates.filter(item => 
            item.date.toLowerCase().includes(searchQuery) ||
            item.type.toLowerCase().includes(searchQuery) ||
            item.text_content.toLowerCase().includes(searchQuery)
        );
    }
    
    // 3. Sort
    filteredUpdates.sort((a, b) => {
        const dateA = new Date(a.updated_timestamp || a.date);
        const dateB = new Date(b.updated_timestamp || b.date);
        if (sortOrder === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });
    
    // Render States
    if (filteredUpdates.length === 0) {
        emptyState.classList.remove('hidden');
        timelineContainer.classList.add('hidden');
    } else {
        emptyState.classList.add('hidden');
        renderTimeline();
    }
}

// Render Timeline Feed Grouped by Date
function renderTimeline() {
    timelineContainer.innerHTML = '';
    timelineContainer.classList.remove('hidden');
    
    // Group updates by date string to keep visual grouping clean
    const groupedByDate = {};
    filteredUpdates.forEach(update => {
        if (!groupedByDate[update.date]) {
            groupedByDate[update.date] = [];
        }
        groupedByDate[update.date].push(update);
    });
    
    // Determine ordering of dates to render
    const uniqueDates = Object.keys(groupedByDate).sort((a, b) => {
        // Find one item from each group to get a timestamp for parsing
        const timestampA = new Date(groupedByDate[a][0].updated_timestamp || a);
        const timestampB = new Date(groupedByDate[b][0].updated_timestamp || b);
        return sortOrder === 'newest' ? timestampB - timestampA : timestampA - timestampB;
    });
    
    uniqueDates.forEach((dateStr, index) => {
        const dayGroup = document.createElement('div');
        dayGroup.className = 'timeline-day-group';
        dayGroup.style.animationDelay = `${index * 0.05}s`;
        
        // Day Marker
        const marker = document.createElement('div');
        marker.className = 'day-marker';
        const dot = document.createElement('div');
        dot.className = 'day-dot';
        marker.appendChild(dot);
        dayGroup.appendChild(marker);
        
        // Day Title
        const title = document.createElement('h2');
        title.className = 'day-title';
        title.textContent = dateStr;
        dayGroup.appendChild(title);
        
        // Updates List Container
        const updatesList = document.createElement('div');
        updatesList.className = 'day-updates-list';
        
        // Render each update under this day
        groupedByDate[dateStr].forEach(update => {
            const card = document.createElement('article');
            card.className = 'update-card';
            card.dataset.id = update.id;
            
            const badgeClass = `badge-${update.type.toLowerCase()}`;
            
            card.innerHTML = `
                <header class="card-header">
                    <span class="badge ${badgeClass}">${update.type}</span>
                </header>
                <div class="card-body">
                    ${update.content_html || `<p>${update.text_content}</p>`}
                </div>
                <div class="card-actions">
                    ${update.link ? `
                        <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="action-link">
                            <span>Docs</span>
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                <polyline points="15 3 21 3 21 9"></polyline>
                                <line x1="10" y1="14" x2="21" y2="3"></line>
                            </svg>
                        </a>
                    ` : ''}
                    <button class="action-btn-tweet" onclick="openTweetModal('${update.id}')">
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            `;
            updatesList.appendChild(card);
        });
        
        dayGroup.appendChild(updatesList);
        timelineContainer.appendChild(dayGroup);
    });
}

// Tweet Composer Modal Logic
window.openTweetModal = function(updateId) {
    const update = allUpdates.find(u => u.id === updateId);
    if (!update) return;
    
    // Set source context preview
    modalBadge.textContent = update.type;
    // Clear existing badge classes and add current one
    modalBadge.className = 'preview-badge';
    const badgeTypeClass = `badge-${update.type.toLowerCase()}`;
    modalBadge.classList.add(badgeTypeClass);
    
    modalDate.textContent = update.date;
    modalSnippet.textContent = update.text_content;
    
    // Prepare tweet draft text
    // Build a nice concise tweet structure
    const datePart = `BigQuery ${update.date}`;
    const typePart = `[${update.type}]`;
    const details = update.text_content;
    const link = update.link || "https://docs.cloud.google.com/bigquery/docs/release-notes";
    
    // Build a conservative text draft
    // Max characters = 280.
    // Twitter URL count = 23 characters for link.
    // Let's compute text budgets
    const headerLine = `🚀 ${datePart} - ${typePart}\n`;
    const footerLine = `\n\nRead details: ${link}`;
    
    // Let's calculate actual character lengths.
    // Twitter counts links as 23 characters regardless of length.
    const urlLengthForTwitter = 23;
    const templateLength = headerLine.length + "\n\nRead details: ".length + urlLengthForTwitter;
    const maxDetailsLength = 280 - templateLength - 4; // safety margins
    
    let textSnippet = details;
    if (details.length > maxDetailsLength) {
        textSnippet = details.substring(0, maxDetailsLength) + "...";
    }
    
    const draftText = `${headerLine}${textSnippet}${footerLine}`;
    tweetTextarea.value = draftText;
    
    // Update counter and display modal
    updateCharCount();
    tweetModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Lock background scroll
    
    // Focus textarea
    setTimeout(() => {
        tweetTextarea.focus();
        tweetTextarea.setSelectionRange(headerLine.length, headerLine.length + textSnippet.length);
    }, 100);
};

function closeTweetModal() {
    tweetModal.classList.add('hidden');
    document.body.style.overflow = ''; // Restore background scroll
}

function updateCharCount() {
    const text = tweetTextarea.value;
    
    // Twitter character counting handles links uniquely: 23 characters for any link
    // Let's implement a simplified character counter that approximates Twitter's counting
    // Find URL in text
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    let countedLength = text.length;
    
    const urls = text.match(urlRegex);
    if (urls) {
        urls.forEach(url => {
            // Subtract raw link length, add 23 characters
            countedLength = countedLength - url.length + 23;
        });
    }
    
    charCounter.textContent = `${countedLength} / 280`;
    
    // Update counter styling based on limits
    charCounter.className = 'char-counter';
    if (countedLength > 280) {
        charCounter.classList.add('danger');
        tweetSubmitBtn.disabled = true;
        tweetSubmitBtn.style.opacity = 0.5;
        tweetSubmitBtn.style.cursor = 'not-allowed';
    } else {
        tweetSubmitBtn.disabled = false;
        tweetSubmitBtn.style.opacity = 1;
        tweetSubmitBtn.style.cursor = 'pointer';
        if (countedLength > 260) {
            charCounter.classList.add('warning');
        }
    }
}

function submitTweet() {
    const tweetText = tweetTextarea.value;
    
    // Build Twitter Intent URL
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    
    // Open in new window
    window.open(tweetUrl, '_blank', 'width=550,height=420,toolbar=no,menubar=no,scrollbars=yes');
    
    closeTweetModal();
    showToast("Opened Twitter compose window!");
}

// UI State Toggles
function showLoading(isLoading) {
    if (isLoading && allUpdates.length === 0) {
        loadingState.classList.remove('hidden');
        timelineContainer.classList.add('hidden');
    } else {
        loadingState.classList.add('hidden');
    }
}

function setRefreshLoadingState(isLoading) {
    const btnText = refreshBtn.querySelector('.btn-text');
    const btnSpinner = refreshBtn.querySelector('.btn-spinner');
    const btnIcon = refreshBtn.querySelector('.btn-icon-label');
    
    if (isLoading) {
        refreshBtn.disabled = true;
        btnText.textContent = "Loading...";
        btnSpinner.classList.remove('hidden');
        btnIcon.classList.add('hidden');
    } else {
        refreshBtn.disabled = false;
        btnText.textContent = "Refresh Feed";
        btnSpinner.classList.add('hidden');
        btnIcon.classList.remove('hidden');
    }
}

function showErrorState(isError) {
    if (isError && allUpdates.length === 0) {
        errorState.classList.remove('hidden');
        timelineContainer.classList.add('hidden');
        emptyState.classList.add('hidden');
    } else {
        errorState.classList.add('hidden');
    }
}

// Theme Handling
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        themeIconSun.classList.remove('hidden');
        themeIconMoon.classList.add('hidden');
    } else {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
        themeIconSun.classList.add('hidden');
        themeIconMoon.classList.remove('hidden');
    }
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark-theme');
    if (isDark) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        themeIconSun.classList.remove('hidden');
        themeIconMoon.classList.add('hidden');
        localStorage.setItem('theme', 'light');
        showToast("Switched to Light Theme");
    } else {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
        themeIconSun.classList.add('hidden');
        themeIconMoon.classList.remove('hidden');
        localStorage.setItem('theme', 'dark');
        showToast("Switched to Dark Theme");
    }
}

// Custom Toast System
function showToast(message, isError = false) {
    toastMessage.textContent = message;
    toast.className = 'toast-container';
    
    if (isError) {
        toast.classList.add('error');
    }
    
    toast.classList.remove('hidden');
    
    // Trigger CSS fade-in
    setTimeout(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(0)';
    }, 10);
    
    // Clear previous timer
    if (window.toastTimer) {
        clearTimeout(window.toastTimer);
    }
    
    window.toastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(10px)';
        
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 300);
    }, 3000);
}
