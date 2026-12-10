const nav=[...document.querySelectorAll('[data-workspace]')];
function switchWorkspace(){const isBroadcast=location.hash==='#broadcast';document.querySelector('#camera-panel').hidden=isBroadcast;document.querySelector('#broadcast').hidden=!isBroadcast;for(const a of nav){const on=a.dataset.workspace===(isBroadcast?'broadcast':'camera');a.classList.toggle('selected',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}window.scrollTo(0,0)}
window.addEventListener('hashchange',switchWorkspace);switchWorkspace();
