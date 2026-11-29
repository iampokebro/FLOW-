import { executeCefRequest } from './cefRequest.js';

let initNodeCounter = 0;

export function buildInitializerNode() {
    initNodeCounter++;

    const nodeEl = document.createElement('div');
    nodeEl.className = 'bp-node init-node';

    nodeEl.innerHTML = `
        <div class="bp-header">
            <div class="bp-title">
                <span class="exec-pin"></span>
                <span>Function #${initNodeCounter}</span>
            </div>
            <button class="btn-remove" title="Remove Node">×</button>
        </div>
        <div class="bp-body">
            <div class="pin-row">
                <label class="pin-label"><span class="pin-label-left"><span class="pin-dot"></span>FName</span></label>
                <input type="text" class="inp-fname" placeholder="Function Name">
            </div>
            <div class="pin-row">
                <label class="pin-label"><span class="pin-label-left"><span class="pin-dot"></span>FGroup</span></label>
                <input type="text" class="inp-fgroup" placeholder="Function Group">
            </div>
            <div class="pin-row">
                <label class="pin-label"><span class="pin-label-left"><span class="pin-dot"></span>RType</span></label>
                <input type="text" class="inp-rtype" placeholder="Return Type">
            </div>
            <div class="pin-row">
                <label class="pin-label"><span class="pin-label-left"><span class="pin-dot"></span>Import</span></label>
                <input type="text" class="inp-import" placeholder="Imports">
            </div>
            <div class="pin-row">
                <label class="pin-label"><span class="pin-label-left"><span class="pin-dot"></span>Code</span></label>
                <textarea class="inp-code" placeholder="Code..."></textarea>
            </div>
        </div>
        <div class="bp-footer">
            <button class="btn-compile">Compile</button>
            <div class="response-box">Ready.</div>
        </div>
    `;

    nodeEl.querySelector('.btn-remove').addEventListener('click', () => nodeEl.remove());

    const compileBtn = nodeEl.querySelector('.btn-compile');
    const responseBox = nodeEl.querySelector('.response-box');

    compileBtn.addEventListener('click', () => {
        const fName  = encodeURIComponent(nodeEl.querySelector('.inp-fname').value);
        const fGroup = encodeURIComponent(nodeEl.querySelector('.inp-fgroup').value);
        const rType  = encodeURIComponent(nodeEl.querySelector('.inp-rtype').value);
        const imp    = encodeURIComponent(nodeEl.querySelector('.inp-import').value);
        const code   = encodeURIComponent(nodeEl.querySelector('.inp-code').value);

        const url = `app://func?Call=iFunc&FName=${fName}&FGroup=${fGroup}&RType=${rType}&Import=${imp}&Code=${code}`;
        executeCefRequest(url, compileBtn, responseBox, 'Compiling...');
    });

    return { element: nodeEl, index: initNodeCounter };
}