document.addEventListener('DOMContentLoaded', () => {
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    if (tabs.length === 0) return;
    
    const currentUrl = tabs[0].url.split('#')[0]; 
    const list = document.getElementById('notes-list');

    loadNotes(currentUrl, list);

    document.getElementById('share-btn').addEventListener('click', () => {
      chrome.storage.local.get(currentUrl, (result) => {
        const annotations = result[currentUrl] || [];
        
        if (annotations.length === 0) {
          alert("No notes to share!");
          return;
        }

        try {
         
          const jsonString = JSON.stringify(annotations);
          const encodedData = btoa(encodeURIComponent(jsonString));

          const shareLink = `${currentUrl}#wa_share=${encodedData}`;

          navigator.clipboard.writeText(shareLink).then(() => {
            const btn = document.getElementById('share-btn');
            const originalText = btn.innerText;
            btn.innerText = "✅ Link Copied!";
            setTimeout(() => btn.innerText = originalText, 2000);
          });
          
        } catch (e) {
          console.error(e);
          alert("Error creating link. Notes might be too long.");
        }
      });
    });
 
    const clearBtn = document.getElementById('clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (confirm("Clear all annotations for this page?")) {
          chrome.storage.local.remove(currentUrl, () => {
            loadNotes(currentUrl, list);
          });
        }
      });
    }
  });
});

function loadNotes(url, listElement) {
  chrome.storage.local.get(url, (result) => {
    const annotations = result[url] || [];
    
    listElement.innerHTML = '';
    
    if (annotations.length === 0) {
      listElement.innerHTML = '<div style="color:#777; text-align:center; padding: 10px;">No notes found on this page.</div>';
      return;
    }

    annotations.forEach(ann => {
      const div = document.createElement('div');
      div.className = 'note-item';
      div.style.borderLeftColor = ann.color;
      
      div.innerHTML = `
        <div class="actions">
          <button class="icon-btn edit-btn" title="Edit">✏️</button>
          <button class="icon-btn del-btn" title="Delete">🗑️</button>
        </div>
        <div class="note-text">"${ann.text.substring(0, 50)}..."</div>
        <div class="note-content" id="content-${ann.id}">${ann.note || 'No comment'}</div>
        <div class="edit-wrapper" id="edit-${ann.id}" style="display:none;">
          <textarea class="edit-area">${ann.note || ''}</textarea>
          <button class="save-btn">Save</button>
        </div>
      `;

      div.querySelector('.del-btn').addEventListener('click', () => {
        if(confirm('Delete this note?')) {
          deleteNote(url, ann.id, () => loadNotes(url, listElement));
        }
      });

      div.querySelector('.edit-btn').addEventListener('click', () => {
        const contentDiv = div.querySelector(`#content-${ann.id}`);
        const editWrapper = div.querySelector(`#edit-${ann.id}`);
        if (editWrapper.style.display === 'none') {
          editWrapper.style.display = 'block';
          contentDiv.style.display = 'none';
        } else {
          editWrapper.style.display = 'none';
          contentDiv.style.display = 'block';
        }
      });

      div.querySelector('.save-btn').addEventListener('click', () => {
        const newText = div.querySelector('.edit-area').value;
        updateNote(url, ann.id, newText, () => loadNotes(url, listElement));
      });

      listElement.appendChild(div);
    });
  });
}

function deleteNote(url, id, callback) {
  chrome.storage.local.get({[url]: []}, (result) => {
    const filtered = result[url].filter(ann => ann.id !== id);
    chrome.storage.local.set({[url]: filtered}, callback);
  });
}

function updateNote(url, id, newNote, callback) {
  chrome.storage.local.get({[url]: []}, (result) => {
    const annotations = result[url];
    const index = annotations.findIndex(a => a.id === id);
    if (index !== -1) {
      annotations[index].note = newNote;
      chrome.storage.local.set({[url]: annotations}, callback);
    }
  });
}