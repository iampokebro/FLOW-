import { generateNodeId, registerNode, unregisterNode, getID } from '../getID.js';

let callNodeCounter = 0;

export function buildSFuncNode() {
    callNodeCounter++;
    const nodeEl = document.createElement('div');
    const nodeId = generateNodeId('sfunc');
    nodeEl.className = 'bp-node call-node';
    nodeEl.dataset.nodeId = nodeId;

    nodeEl.innerHTML = `
        <div class="bp-header">
            <div class="bp-title" style="display:flex;align-items:center;gap:6px;">
                <span class="wire-pin wire-in" data-pin="in" data-pin-name="exec_in" title="Input Pointer (Connect Wire)"
                    style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#38bdf8;border:2px solid #ffffff;cursor:crosshair;flex-shrink:0;"></span>
                <span class="exec-pin"></span>
                <span>Call Function #${callNodeCounter}</span>
            </div>
            <button class="btn-remove" title="Remove Node">×</button>
        </div>
        <div class="bp-body">
            <div class="pin-row">
                <label class="pin-label"><span class="pin-label-left"><span class="pin-dot"></span>FName</span></label>
                <input type="text" class="inp-fname" placeholder="Function Name">
            </div>
        </div>
        <div class="bp-footer">
            <button type="button" class="btn-call">Call</button>
            <div class="response-box">Ready.</div>
        </div>
    `;

    let storedLAdress = '';

    registerNode(nodeId, nodeEl, () => ({
        nodeType: 'sFuncCall',
        index: callNodeCounter,
        fName: nodeEl.querySelector('.inp-fname').value.trim(),
        lAdress: storedLAdress,
        sourceNodeId: nodeEl.dataset.sourceNodeId || null
    }));

    nodeEl.querySelector('.btn-remove').addEventListener('click', () => {
        unregisterNode(nodeId);
        nodeEl.remove();
    });

    const fnameInput = nodeEl.querySelector('.inp-fname');
    const callBtn = nodeEl.querySelector('.btn-call');
    const responseBox = nodeEl.querySelector('.response-box');

    nodeEl.addEventListener('wire-connection-change', (e) => {
        const connectedId = e.detail.sourceNodeId;
        if (connectedId) {
            const sourceData = getID(connectedId);
            responseBox.style.color = '#38bdf8';
            responseBox.textContent = `Linked: ${sourceData?.spaceName || connectedId}`;
        } else {
            storedLAdress = '';
            responseBox.style.color = '';
            responseBox.textContent = 'Ready.';
        }
    });

    callBtn.addEventListener('click', async () => {
        const fNameRaw = fnameInput.value.trim();
        const connectedId = nodeEl.dataset.sourceNodeId;
        const sourceData = connectedId ? getID(connectedId) : null;
        const spaceName = sourceData?.spaceName || '';

        if (!spaceName) {
            responseBox.style.color = '#f87171';
            responseBox.textContent = 'No connected LocalSpace node.';
            return;
        }

        callBtn.disabled = true;
        responseBox.style.color = '#fbbf24';
        responseBox.textContent = 'Fetching pointer...';

        try {
            // 1st query: get address/ID from the connected LocalSpace node
            const pUrl = `app://func?Call=lSpace&SName=${encodeURIComponent(spaceName)}&CMD=P`;
            const pRes = await fetch(pUrl);
            const pText = (await pRes.text()).trim();

            if (!pRes.ok || !pText || pText.toLowerCase() === 'fail') {
                storedLAdress = '';
                responseBox.style.color = '#f87171';
                responseBox.textContent = pText || 'fail';
                return;
            }

            storedLAdress = pText;

            // 2nd query: call sFunc with FName and the retrieved LAdress
            responseBox.textContent = 'Calling function...';
            const sUrl = `app://func?Call=sFunc&FName=${encodeURIComponent(fNameRaw)}&LAdress=${encodeURIComponent(storedLAdress)}`;
            const sRes = await fetch(sUrl);
            const sText = (await sRes.text()).trim();

            if (sRes.ok) {
                responseBox.style.color = '#4ade80';
                responseBox.textContent = sText || 'Done.';
            } else {
                responseBox.style.color = '#f87171';
                responseBox.textContent = sText || 'Request failed.';
            }
        } catch (err) {
            responseBox.style.color = '#f87171';
            responseBox.textContent = `Error: ${err.message}`;
        } finally {
            callBtn.disabled = false;
        }
    });

    return { element: nodeEl, index: callNodeCounter, id: nodeId };
}