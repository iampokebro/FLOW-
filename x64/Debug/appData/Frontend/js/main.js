import { loadASTData } from './astLoader.js';
import { GraphCanvas } from './canvas.js';
import {
    buildInitializerNode,
    buildFunctionCallNode,
    buildLocalSpaceNode,
    buildSFuncNode
} from './nodes.js';
import { SearchPalette } from './search.js';

function populateStarterBlueprint(canvas) {
    // 1. Function #1 (left)
    const fnNodeObj = buildInitializerNode();
    const fnEl = fnNodeObj.element;
    const fnNameInp = fnEl.querySelector('input[placeholder*="Function"], .inp-fname, input[type="text"]');
    const rTypeInp = fnEl.querySelector('input[placeholder*="Return"], .inp-rtype');
    const codeArea = fnEl.querySelector('textarea');

    if (fnNameInp) fnNameInp.value = 'add';
    if (rTypeInp) rTypeInp.value = 'int';
    if (codeArea) codeArea.value = 'int i = 2;';
    canvas.addNode(fnEl, 45, 95);

    // 2. Call Function #1 (right)
    const sfuncObj = buildSFuncNode();
    const sfuncEl = sfuncObj.element;
    const callFnameInp = sfuncEl.querySelector('.inp-fname');
    if (callFnameInp) callFnameInp.value = 'add';
    canvas.addNode(sfuncEl, 735, 115);
}

async function init() {
    const canvas = new GraphCanvas('viewport', 'worldCanvas');

    const search = new SearchPalette({
        overlayId: 'searchOverlay',
        inputId: 'searchInput',
        resultsId: 'searchResults',
        onSelect: (fnMeta) => {
            const { x, y } = canvas.getSpawnCoordsFromCursor();
            const nodeEl = buildFunctionCallNode(fnMeta);
            canvas.addNode(nodeEl, x, y);
        },
        onLocalSpaceCreated: (payload) => {
            const { x, y } = canvas.getSpawnCoordsFromCursor();
            const nodeEl = buildLocalSpaceNode(payload);
            canvas.addNode(nodeEl, x, y);
        },
        onSFuncCreated: () => {
            const { x, y } = canvas.getSpawnCoordsFromCursor();
            const { element } = buildSFuncNode();
            canvas.addNode(element, x, y);
        }
    });

    const astFunctions = await loadASTData();
    search.setItems(astFunctions);

    document.getElementById('openSearchBtn').addEventListener('click', () => search.open());

    document.getElementById('addNodeBtn').addEventListener('click', () => {
        const { element, index } = buildInitializerNode();
        const offset = (index % 6) * 32;
        canvas.addNode(element, 60 + offset - canvas.panX, 95 + offset - canvas.panY);
    });

    populateStarterBlueprint(canvas);
}

init();