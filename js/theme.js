// Runs before the page is drawn, so a remembered theme never flashes the main one first.
try { const look = localStorage.getItem('talon-theme'); if (look) document.documentElement.dataset.look = look; } catch {}
