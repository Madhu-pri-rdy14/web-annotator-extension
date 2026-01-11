console.log("Web Annotator Pro: Active");


let currentSelectionRange = null;
let currentEditingId = null; 
let currentEditingColor = '#ffeb3b'; 


const tooltip = document.createElement('div');
tooltip.id = 'wa-tooltip';
tooltip.innerHTML = `
  <textarea id="wa-note-input" placeholder="Add a note..."></textarea>
  
  <div class="wa-row" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
    <div id="wa-colors" style="display: flex; gap: 5px;">
      <span class="wa-color-btn" style="background: #ffeb3b" data-color="#ffeb3b" title="Yellow"></span>
      <span class="wa-color-btn" style="background: #a5d6a7" data-color="#a5d6a7" title="Green"></span>
      <span class="wa-color-btn" style="background: #90caf9" data-color="#90caf9" title="Blue"></span>
      <span class="wa-color-btn" style="background: #f44336" data-color="#f44336" title="Red"></span>
      <span class="wa-color-btn" style="background: #f48fb1" data-color="#f48fb1" title="Pink"></span>
    </div>
  </div>

  <div class="wa-row" style="display: flex; justify-content: space-between; gap: 10px;">
    <button id="wa-delete-btn" style="background: #eee; color: #333; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; flex: 1;">
      🗑️ Delete
    </button>
    
    <button id="wa-save-main-btn" style="background: #4CAF50; color: white; border: none; padding: 5px 15px; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 12px; flex: 1;">
      Save
    </button>
  </div>
`;
document.body.appendChild(tooltip);


document.addEventListener('mouseup', (e) => {
  if (tooltip.contains(e.target)) return;

  const selection = window.getSelection();

  if (e.target.classList.contains('wa-highlight')) {
    const id = e.target.dataset.id;
    const note = e.target.dataset.note;
    const color = e.target.style.backgroundColor; 
    
    currentEditingId = id;
    currentEditingColor = color; 
    currentSelectionRange = null;
    
    document.getElementById('wa-note-input').value = note;
    showTooltip(e.pageX, e.pageY);
    return;
  }

  if (selection.toString().length > 0) {
    currentSelectionRange = selection.getRangeAt(0);
    currentEditingId = null;
    currentEditingColor = '#ffeb3b'; 
    document.getElementById('wa-note-input').value = ""; 
    showTooltip(e.pageX, e.pageY);
  } else {
    hideTooltip();
  }
});

function showTooltip(x, y) {
  tooltip.style.left = `${x}px`;
  tooltip.style.top = `${y + 15}px`;
  tooltip.style.display = 'block';
}

function hideTooltip() {
  tooltip.style.display = 'none';
  currentSelectionRange = null;
  currentEditingId = null;
}


tooltip.addEventListener('click', (e) => {
  const noteInput = document.getElementById('wa-note-input');
  

  if (e.target.classList.contains('wa-color-btn')) {
    const color = e.target.dataset.color;
    saveAction(color, noteInput.value);
  }

  if (e.target.id === 'wa-save-main-btn') {

    saveAction(currentEditingColor, noteInput.value);
  }

  if (e.target.id === 'wa-delete-btn') {
    if (currentEditingId) {
      removeAnnotation(currentEditingId);
      hideTooltip();
    } else {
      hideTooltip();
    }
  }
});

function saveAction(color, note) {
  if (currentEditingId) {

    updateHighlightDOM(currentEditingId, color, note);
    saveToStorage(null, color, note, currentEditingId, true);
  } 
  else if (currentSelectionRange) {

    const id = Date.now().toString();
    const text = currentSelectionRange.toString();
    
    applyHighlight(currentSelectionRange, color, note, id);
    saveToStorage(text, color, note, id, false);
    
    window.getSelection().removeAllRanges();
  }
  hideTooltip();
}

function applyHighlight(range, color, note, id) {
  const span = document.createElement('span');
  span.className = 'wa-highlight';
  span.style.backgroundColor = color;
  span.dataset.note = note;
  span.dataset.id = id;
  span.title = note;
  
  try {
    range.surroundContents(span);
  } catch (e) {
    span.textContent = range.toString();
    range.deleteContents();
    range.insertNode(span);
  }
}

function updateHighlightDOM(id, color, note) {
  const span = document.querySelector(`.wa-highlight[data-id="${id}"]`);
  if (span) {
    span.style.backgroundColor = color;
    span.dataset.note = note;
    span.title = note;
  }
}

function saveToStorage(text, color, note, id, isUpdate) {
  const pageUrl = window.location.href;
  chrome.storage.local.get({[pageUrl]: []}, (result) => {
    let annotations = result[pageUrl];
    
    if (isUpdate) {
      const index = annotations.findIndex(a => a.id === id);
      if (index !== -1) {
        annotations[index].color = color;
        annotations[index].note = note;
      }
    } else {
      annotations.push({ text, color, note, id, date: new Date().toISOString() });
    }
    
    chrome.storage.local.set({[pageUrl]: annotations});
  });
}

function removeAnnotation(id) {
  const pageUrl = window.location.href;

  const span = document.querySelector(`.wa-highlight[data-id="${id}"]`);
  if (span) {
    const textNode = document.createTextNode(span.textContent);
    span.parentNode.replaceChild(textNode, span);
  }

  chrome.storage.local.get({[pageUrl]: []}, (result) => {
    const filtered = result[pageUrl].filter(ann => ann.id !== id);
    chrome.storage.local.set({[pageUrl]: filtered});
  });
}

function loadAnnotations() {
  const pageUrl = window.location.href;
  chrome.storage.local.get(pageUrl, (result) => {
    const annotations = result[pageUrl] || [];
    annotations.forEach(ann => restoreHighlight(ann));
  });
}

function restoreHighlight(ann) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
  let node;
  while (node = walker.nextNode()) {
    if (node.nodeValue.includes(ann.text) && node.parentNode.className !== 'wa-highlight') {
      const index = node.nodeValue.indexOf(ann.text);
      if (index >= 0) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + ann.text.length);
        applyHighlight(range, ann.color, ann.note, ann.id);
        break; 
      }
    }
  }
}

chrome.storage.onChanged.addListener((changes, namespace) => {
  const pageUrl = window.location.href;
  if (changes[pageUrl]) {
    location.reload(); 
  }
});

loadAnnotations();

function checkShareLink() {
  const hash = window.location.hash;
  
  if (hash.startsWith('#wa_share=')) {
    try {
     
      const encodedData = hash.replace('#wa_share=', '');
      
      const jsonString = decodeURIComponent(atob(encodedData));
      const sharedAnnotations = JSON.parse(jsonString);

      if (Array.isArray(sharedAnnotations) && sharedAnnotations.length > 0) {
        const confirmImport = confirm(`Web Annotator Pro:\n\nThis link contains ${sharedAnnotations.length} shared notes.\nDo you want to import them?`);
        if (confirmImport) {
          const pageUrl = window.location.href.split('#')[0];
          chrome.storage.local.get({[pageUrl]: []}, (result) => {
            let existing = result[pageUrl];
            sharedAnnotations.forEach(sharedAnn => {
              if (!existing.find(e => e.id === sharedAnn.id)) {
                existing.push(sharedAnn);
              }
            });
            chrome.storage.local.set({[pageUrl]: existing}, () => {
              alert("Notes imported successfully!");
              history.pushState("", document.title, window.location.pathname + window.location.search);
              location.reload();
            });
          });
        }
      }
    } catch (e) {
      console.error("Failed to parse shared annotations", e);
    }
  }
}

checkShareLink();