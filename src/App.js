import { useState, useEffect } from 'react';
import './App.css';

const BASE_URL = 'https://pokeapi.co/api/v2';
const PAGE_SIZE = 20;
const FAV_KEY = 'pokedex_favorites';
const ALL_TYPES = [
  'normal', 'fire', 'water', 'grass', 'electric', 'ice',
  'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
  'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'
];

async function fetchList(limit, offset) {
  const res = await fetch(`${BASE_URL}/pokemon?limit=${limit}&offset=${offset}`);
  if (!res.ok) throw new Error('something went wrong fetching the list');
  return res.json();
}

async function fetchDetail(name) {
  const res = await fetch(`${BASE_URL}/pokemon/${name}`);
  if (!res.ok) throw new Error(`couldnt fetch ${name}`);
  return res.json();
}

function getIdFromUrl(url) {
  const parts = url.split('/').filter(Boolean);
  return parts[parts.length - 1];
}

function artworkUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

function loadFavs() {
  try {
    const data = localStorage.getItem(FAV_KEY);
    return data ? new Set(JSON.parse(data)) : new Set();
  } catch {
    return new Set();
  }
}

function saveFavs(set) {
  localStorage.setItem(FAV_KEY, JSON.stringify([...set]));
}

function App() {
  const [pokemonList, setPokemonList] = useState([]);
  const [details, setDetails] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [showFavs, setShowFavs] = useState(false);
  const [page, setPage] = useState(1);
  const [favorites, setFavorites] = useState(() => loadFavs());
  const [modalName, setModalName] = useState(null);

  // fetch the big list once when app loads
  useEffect(() => {
    fetchList(493, 0)
      .then((data) => {
        setPokemonList(data.results);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  // whenever page changes, load details for those 20 pokemon
  // replace effect 2 with this
useEffect(() => {
  if (pokemonList.length === 0) return;

  const start = (page - 1) * PAGE_SIZE;

  // use the full list here, not the type-filtered one
  // because type filter needs details to work
  let list = showFavs
    ? pokemonList.filter((p) => favorites.has(p.name))
    : pokemonList;

  if (search.trim()) {
    list = list.filter((p) =>
      p.name.toLowerCase().includes(search.toLowerCase().trim())
    );
  }

  // dont apply filterType here — let all 20 load
  const currentPageItems = list.slice(start, start + PAGE_SIZE);
  const needToFetch = currentPageItems.map((p) => p.name).filter((n) => !details[n]);

  if (needToFetch.length === 0) return;

  Promise.allSettled(needToFetch.map(fetchDetail)).then((results) => {
    const fresh = {};
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') fresh[needToFetch[i]] = r.value;
    });
    setDetails((prev) => ({ ...prev, ...fresh }));
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [page, pokemonList]);

  // when someone clicks a card, fetch that pokemons detail if we dont have it
  useEffect(() => {
    if (!modalName) return;
    if (details[modalName]) return;

    fetchDetail(modalName).then((data) => {
      setDetails((prev) => ({ ...prev, [modalName]: data }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalName]);

  // reset to page 1 any time the user changes a filter
  useEffect(() => {
    setPage(1);
  }, [search, filterType, showFavs]);

  // close modal on escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // build the filtered list step by step
  let filtered = showFavs
    ? pokemonList.filter((p) => favorites.has(p.name))
    : pokemonList;

  if (search.trim()) {
    filtered = filtered.filter((p) =>
      p.name.toLowerCase().includes(search.toLowerCase().trim())
    );
  }

if (filterType) {
  filtered = filtered.filter((p) => {
    const d = details[p.name];
    if (!d) return true;  // keep it visible while loading
    return d.types.some((t) => t.type.name === filterType);
  });
}

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const startIndex = (page - 1) * PAGE_SIZE;
  const visiblePage = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  function toggleFavorite(name) {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      saveFavs(next);
      return next;
    });
  }

  function openModal(name) {
    setModalName(name);
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    setModalName(null);
    document.body.style.overflow = '';
  }

  function goToPage(p) {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (loading) return <p className="status-msg">Loading pokemon...</p>;

  if (error) return (
    <div className="status-msg">
      <p>Error: {error}</p>
      <button onClick={() => window.location.reload()}>try again</button>
    </div>
  );

  return (
    <div className="app">

      <header className="header">
        <h1>Pokédex</h1>
        <p>{pokemonList.length} pokemon · ⭐ {favorites.size} saved</p>
      </header>

      <div className="container">

        <div className="tabs">
          <button
            className={!showFavs ? 'tab active' : 'tab'}
            onClick={() => setShowFavs(false)}
          >
            All
          </button>
          <button
            className={showFavs ? 'tab active' : 'tab'}
            onClick={() => setShowFavs(true)}
          >
            Favourites ({favorites.size})
          </button>
        </div>

        <div className="controls">
          <input
            type="text"
            className="search-input"
            placeholder="search by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="type-select"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="">all types</option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {visiblePage.length === 0 ? (
          <p className="status-msg">
            {showFavs ? 'no favourites yet' : 'no results found'}
          </p>
        ) : (
          <div className="grid">
            {visiblePage.map((pokemon) => {
              const d = details[pokemon.name] || null;
              const id = d ? d.id : getIdFromUrl(pokemon.url);
              const isFav = favorites.has(pokemon.name);

              return (
                <div
                  key={pokemon.name}
                  className="card"
                  onClick={() => openModal(pokemon.name)}
                >
                  <button
                    className="fav-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(pokemon.name);
                    }}
                  >
                    {isFav ? '⭐' : '☆'}
                  </button>

                  <span className="pokemon-num">#{String(id).padStart(3, '0')}</span>

                  <img
                    src={artworkUrl(id)}
                    alt={pokemon.name}
                    className="pokemon-img"
                    loading="lazy"
                    onError={(e) => {
                      e.target.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
                    }}
                  />

                  <p className="pokemon-name">{pokemon.name}</p>

                  <div className="type-list">
                    {d
                      ? d.types.map((t) => (
                          <span key={t.type.name} className={`type-badge type-${t.type.name}`}>
                            {t.type.name}
                          </span>
                        ))
                      : <span className="loading-types">...</span>
                    }
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <button
              className="page-btn"
              onClick={() => goToPage(page - 1)}
              disabled={page === 1}
            >
              prev
            </button>
            <span className="page-text">page {page} of {totalPages}</span>
            <button
              className="page-btn"
              onClick={() => goToPage(page + 1)}
              disabled={page === totalPages}
            >
              next
            </button>
          </div>
        )}

      </div>

      {modalName && (
        <div
          className="overlay"
          onClick={(e) => e.target === e.currentTarget && closeModal()}
        >
          <div className="modal">

            <div className="modal-top-bar">
              <button className="modal-fav-btn" onClick={() => toggleFavorite(modalName)}>
                {favorites.has(modalName) ? '⭐' : '☆'}
              </button>
              <button className="modal-close-btn" onClick={closeModal}>✕</button>
            </div>

            {!details[modalName] ? (
              <p className="status-msg">loading...</p>
            ) : (() => {
              const d = details[modalName];
              return (
                <>
                  <img
                    className="modal-img"
                    src={artworkUrl(d.id)}
                    alt={d.name}
                    onError={(e) => {
                      e.target.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${d.id}.png`;
                    }}
                  />

                  <h2 className="modal-name">
                    #{String(d.id).padStart(3, '0')} {d.name}
                  </h2>

                  <div className="type-list" style={{ justifyContent: 'center', marginBottom: 16 }}>
                    {d.types.map((t) => (
                      <span key={t.type.name} className={`type-badge type-${t.type.name}`}>
                        {t.type.name}
                      </span>
                    ))}
                  </div>

                  <div className="modal-info-row">
                    <span>height: {d.height / 10}m</span>
                    <span>weight: {d.weight / 10}kg</span>
                    <span>base xp: {d.base_experience ?? '—'}</span>
                  </div>

                  <p className="section-label">abilities</p>
                  <div className="abilities-list">
                    {d.abilities.map((a) => (
                      <span key={a.ability.name} className="ability-chip">
                        {a.ability.name}{a.is_hidden ? ' *' : ''}
                      </span>
                    ))}
                  </div>

                  <p className="section-label">base stats</p>
                  {d.stats.map((s) => (
                    <div key={s.stat.name} className="stat-row">
                      <span className="stat-label">{s.stat.name}</span>
                      <span className="stat-num">{s.base_stat}</span>
                      <div className="stat-track">
                        <div
                          className="stat-fill"
                          style={{ width: `${Math.round((s.base_stat / 255) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        </div>
      )}

    </div>
  );
}

export default App;