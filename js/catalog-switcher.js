(function () {
  const experiences = {
    rb4: document.getElementById('catalog-rb4'),
    yarg: document.getElementById('catalog-yarg'),
  };
  const collectionButtons = {
    rb4: document.getElementById('btn-catalog-rb4'),
    yarg: document.getElementById('btn-catalog-yarg'),
  };
  const collectionNames = {
    rb4: 'Rock Band 4',
    yarg: 'YARG',
  };
  const yargDataUrl = new URL('yarg-songs.json', document.baseURI);
  const totalLabel = document.getElementById('active-catalog-total');
  const yargResults = document.getElementById('results-yarg');
  const yargViews = document.getElementById('yarg-views');
  const yargViewButtons = {
    artist: document.getElementById('btn-yarg-artist'),
    title: document.getElementById('btn-yarg-title'),
    year: document.getElementById('btn-yarg-year'),
  };
  const yargViewNames = {
    artist: 'Artist',
    title: 'Title',
    year: 'Year',
  };
  let activeCollection = 'rb4';
  let yargLoadPromise;

  function getYargViewFromHash() {
    const match = /^#yarg-(artist|title|year)-/.exec(location.hash);
    return match && match[1];
  }

  function getEntries(experience) {
    const activeView = experience.querySelector('.view.active');
    return activeView ? Array.from(activeView.querySelectorAll('.entry')) : [];
  }

  function updateSearch(experienceKey) {
    const experience = experiences[experienceKey];
    const input = document.getElementById(`search-${experienceKey}`);
    const resultLabel = document.getElementById(`results-${experienceKey}`);
    const query = input.value.trim().toLocaleLowerCase();
    const entries = getEntries(experience);
    let matches = 0;

    experience.querySelectorAll('.view').forEach(view => {
      const sections = view.querySelectorAll('.columns > .section');
      sections.forEach(section => {
        let sectionMatches = 0;
        section.querySelectorAll('.entry').forEach(entry => {
          const text = (entry.dataset.search || entry.textContent).toLocaleLowerCase();
          const isMatch = !query || text.includes(query);
          entry.hidden = !isMatch;
          if (isMatch) {
            sectionMatches += 1;
          }
        });
        if (view.classList.contains('active')) matches += sectionMatches;
        section.hidden = sectionMatches === 0;
      });

      const index = view.querySelector('.index');
      if (index) {
        index.querySelectorAll('.chip').forEach(chip => {
          const href = chip.getAttribute('href');
          if (!href || !href.startsWith('#')) return;
          const target = document.getElementById(href.slice(1));
          if (!target || !view.contains(target)) return;
          const count = target.querySelectorAll('.entry:not([hidden])').length;
          const countLabel = chip.querySelector('.count');
          if (countLabel) countLabel.textContent = count.toLocaleString();
          chip.hidden = count === 0;
        });
      }
    });

    const name = collectionNames[experienceKey];
    resultLabel.textContent = query
      ? `Showing ${matches.toLocaleString()} of ${entries.length.toLocaleString()} ${name} songs`
      : `${entries.length.toLocaleString()} ${name} songs`;
  }

  function activateCollection(which) {
    activeCollection = which;
    Object.keys(experiences).forEach(key => {
      const active = key === which;
      experiences[key].classList.toggle('active', active);
      experiences[key].hidden = !active;
      collectionButtons[key].setAttribute('aria-selected', String(active));
      collectionButtons[key].setAttribute('aria-pressed', String(active));
    });
    const total = getEntries(experiences[which]).length;
    totalLabel.textContent = total
      ? `${collectionNames[which]} songs: ${total.toLocaleString()}`
      : `${collectionNames[which]} song collection`;
    updateSearch(which);
    if (which === 'yarg') loadYargCatalog();
  }

  function activateYargView(which) {
    yargViews.querySelectorAll('.view').forEach(view => {
      const active = view.id === `view-yarg-${which}`;
      view.classList.toggle('active', active);
      yargViewButtons[view.dataset.view].setAttribute('aria-selected', String(active));
      yargViewButtons[view.dataset.view].setAttribute('aria-pressed', String(active));
    });
    updateSearch('yarg');
  }

  function displayValue(value) {
    return value == null ? '' : String(value).trim();
  }

  function formatDuration(value) {
    const milliseconds = Number(value);
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) return '';
    const totalSeconds = Math.round(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  function groupKey(song, view) {
    if (view === 'year') return displayValue(song.Year) || 'Unknown';
    const value = displayValue(view === 'artist' ? song.Artist : song.Name);
    const first = value.charAt(0).toLocaleUpperCase();
    return /^[A-Z]$/.test(first) ? first : '#';
  }

  function groupIdPart(value) {
    if (value === '#') return 'other';
    return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
  }

  function compareSongs(a, b, view) {
    if (view === 'year') {
      const yearA = Number(a.Year);
      const yearB = Number(b.Year);
      if (Number.isFinite(yearA) && Number.isFinite(yearB) && yearA !== yearB) return yearB - yearA;
    }
    const primaryA = displayValue(view === 'artist' ? a.Artist : a.Name);
    const primaryB = displayValue(view === 'artist' ? b.Artist : b.Name);
    const primary = primaryA.localeCompare(primaryB, undefined, { sensitivity: 'base', numeric: true });
    if (primary) return primary;
    return displayValue(view === 'artist' ? a.Name : a.Artist).localeCompare(
      displayValue(view === 'artist' ? b.Name : b.Artist),
      undefined,
      { sensitivity: 'base', numeric: true }
    );
  }

  function makeSongEntry(song) {
    const entry = document.createElement('li');
    entry.className = 'entry yarg-entry';
    entry.dataset.search = Object.values(song)
      .filter(value => value != null)
      .map(value => String(value))
      .join(' ')
      .toLocaleLowerCase();

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = displayValue(song.Name);
    entry.append(title);

    const dots = document.createElement('span');
    dots.className = 'dots';
    dots.setAttribute('aria-hidden', 'true');
    entry.append(dots);

    const artist = document.createElement('span');
    artist.className = 'artist';
    artist.textContent = displayValue(song.Artist);
    entry.append(artist);

    const primaryDetails = [];
    const year = displayValue(song.Year);
    const album = displayValue(song.Album);
    if (year) primaryDetails.push(year);
    if (album) primaryDetails.push(album);
    if (primaryDetails.length) {
      const metadata = document.createElement('span');
      metadata.className = 'muted primary-meta';
      metadata.textContent = `(${primaryDetails.join(' • ')})`;
      entry.append(metadata);
    }

    const extraDetails = [];
    const genre = displayValue(song.Genre);
    if (genre) extraDetails.push(`Genre: ${genre}`);
    const charter = displayValue(song.Charter);
    if (charter) extraDetails.push(`Charter: ${charter}`);
    const playlist = displayValue(song.Playlist);
    if (playlist) extraDetails.push(`Playlist: ${playlist}`);
    const length = formatDuration(song.songlength);
    if (length) extraDetails.push(`Length: ${length}`);
    extraDetails.push(Number(song.chartsAvailable) ? 'Charts available' : 'No charts listed');
    const details = document.createElement('span');
    details.className = 'yarg-details';
    details.textContent = extraDetails.join(' • ');
    entry.append(details);
    return entry;
  }

  function renderYargViews(songs) {
    yargViews.replaceChildren();
    Object.keys(yargViewNames).forEach(viewName => {
      const groups = new Map();
      songs.forEach(song => {
        const key = groupKey(song, viewName);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(song);
      });

      const view = document.createElement('section');
      view.id = `view-yarg-${viewName}`;
      view.className = `view${viewName === 'artist' ? ' active' : ''}`;
      view.dataset.view = viewName;
      view.setAttribute('role', 'tabpanel');
      view.setAttribute('aria-labelledby', `btn-yarg-${viewName}`);

      const heading = document.createElement('h1');
      heading.className = 'visually-hidden';
      heading.textContent = `YARG songs grouped by ${yargViewNames[viewName]}`;
      view.append(heading);

      const index = document.createElement('section');
      index.className = 'index';
      index.setAttribute('aria-label', `${yargViewNames[viewName]} index`);

      const groupKeys = Array.from(groups.keys()).sort((a, b) => {
        if (viewName !== 'year') {
          if (a === '#') return 1;
          if (b === '#') return -1;
        }
        const numberA = Number(a);
        const numberB = Number(b);
        if (viewName === 'year' && Number.isFinite(numberA) && Number.isFinite(numberB)) {
          return numberB - numberA;
        }
        return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
      });

      groupKeys.forEach(key => {
        const id = `yarg-${viewName}-sec-${groupIdPart(key)}`;
        const chip = document.createElement('a');
        chip.className = 'chip';
        chip.href = `#${id}`;
        chip.append(document.createTextNode(key));
        const count = document.createElement('span');
        count.className = 'count';
        count.textContent = groups.get(key).length.toLocaleString();
        chip.append(count);
        index.append(chip);
      });
      view.append(index);

      const columns = document.createElement('main');
      columns.className = 'columns';
      groupKeys.forEach(key => {
        const section = document.createElement('section');
        section.className = 'section';
        section.id = `yarg-${viewName}-sec-${groupIdPart(key)}`;

        const letter = document.createElement('h2');
        letter.className = 'letter';
        letter.textContent = key;
        section.append(letter);

        const entries = document.createElement('ul');
        entries.className = 'entries';
        groups.get(key).sort((a, b) => compareSongs(a, b, viewName))
          .forEach(song => entries.append(makeSongEntry(song)));
        section.append(entries);
        columns.append(section);
      });
      view.append(columns);
      yargViews.append(view);
    });
  }

  function validateSongs(songs) {
    if (!Array.isArray(songs) || songs.length === 0) {
      throw new Error('The YARG catalog must be a non-empty JSON array.');
    }
    const requiredFields = ['Name', 'Artist', 'Album', 'Genre', 'Charter', 'Year'];
    const invalidIndex = songs.findIndex(song =>
      !song ||
      typeof song !== 'object' ||
      requiredFields.some(field => typeof song[field] !== 'string' || !song[field].trim()) ||
      typeof song.songlength !== 'number' ||
      !Number.isFinite(song.songlength) ||
      typeof song.chartsAvailable !== 'number' ||
      !Number.isFinite(song.chartsAvailable)
    );
    if (invalidIndex !== -1) {
      throw new Error(`YARG song record ${invalidIndex + 1} is missing required Ouvert fields.`);
    }
    return songs;
  }

  function loadYargCatalog() {
    if (yargLoadPromise) return yargLoadPromise;
    yargResults.textContent = 'Loading YARG songs…';
    yargLoadPromise = fetch(yargDataUrl)
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(validateSongs)
      .then(songs => {
        renderYargViews(songs);
        Object.keys(yargViewButtons).forEach(key => {
          yargViewButtons[key].disabled = false;
        });
        const deepLinkedView = getYargViewFromHash();
        if (deepLinkedView) activateYargView(deepLinkedView);
        updateSearch('yarg');
        if (activeCollection === 'yarg') {
          totalLabel.textContent = `${collectionNames.yarg} songs: ${songs.length.toLocaleString()}`;
        }
      })
      .catch(error => {
        console.error('Unable to load the YARG catalog.', error);
        yargResults.textContent = location.protocol === 'file:'
          ? 'Unable to load YARG songs from a local file. Browsers block fetching the separate JSON catalog from file:// pages. Serve this folder over HTTP, for example by running python -m http.server 8000 here and opening http://localhost:8000/.'
          : `Unable to load YARG songs: ${error.message}. Check yarg-songs.json and click YARG to retry.`;
        if (activeCollection === 'yarg') totalLabel.textContent = 'YARG catalog unavailable';
        yargLoadPromise = null;
      });
    return yargLoadPromise;
  }

  collectionButtons.rb4.addEventListener('click', () => activateCollection('rb4'));
  collectionButtons.yarg.addEventListener('click', () => activateCollection('yarg'));
  Object.keys(yargViewButtons).forEach(key => {
    yargViewButtons[key].addEventListener('click', () => activateYargView(key));
  });
  ['artist', 'title', 'year'].forEach(key => {
    document.getElementById(`btn-${key}`).addEventListener('click', () => updateSearch('rb4'));
  });
  document.getElementById('search-rb4').addEventListener('input', () => updateSearch('rb4'));
  document.getElementById('search-yarg').addEventListener('input', () => updateSearch('yarg'));

  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#yarg-')) {
      activateCollection('yarg');
      const viewName = getYargViewFromHash();
      if (viewName) activateYargView(viewName);
    } else if (/^#(artist|title|year)-/.test(location.hash)) {
      activateCollection('rb4');
      const viewName = /^#(artist|title|year)-/.exec(location.hash)[1];
      document.getElementById(`btn-${viewName}`).click();
    }
  });

  updateSearch('rb4');
  if (location.hash.startsWith('#yarg-')) activateCollection('yarg');
})();
