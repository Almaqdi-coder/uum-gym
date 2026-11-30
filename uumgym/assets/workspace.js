document.addEventListener('DOMContentLoaded', () => {
    const date = document.getElementById('session-date');
    const available = document.getElementById('available-only');
    if (!date || !available) return;
    const cards = [...document.querySelectorAll('[data-session-date]')];
    function filter() {
        let shown = 0;
        cards.forEach(card => {
            const visible = (!date.value || card.dataset.sessionDate === date.value)
                && (!available.checked || Number(card.dataset.available) > 0);
            card.hidden = !visible;
            if (visible) shown++;
        });
        document.getElementById('session-count').textContent = `${shown} session${shown === 1 ? '' : 's'} shown`;
        document.getElementById('session-empty').hidden = shown > 0;
    }
    date.addEventListener('change', filter);
    available.addEventListener('change', filter);
    document.getElementById('reset-filters').addEventListener('click', () => {
        date.value = '';
        available.checked = false;
        filter();
    });
    filter();
});
