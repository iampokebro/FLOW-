export async function executeCefRequest(url, buttonEl, responseBox, pendingLabel) {
    buttonEl.disabled = true;
    responseBox.style.color = '#fbbf24';
    responseBox.textContent = pendingLabel;

    try {
        const res = await fetch(url);
        const textResponse = await res.text();
        responseBox.style.color = res.ok ? '#4ade80' : '#f87171';
        responseBox.textContent = textResponse;
    } catch (err) {
        responseBox.style.color = '#f87171';
        responseBox.textContent = `Error: ${err.message}`;
    } finally {
        buttonEl.disabled = false;
    }
}