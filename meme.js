document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'memes';

    const memeForm = document.getElementById('meme-form');
    const imageLinkInput = document.getElementById('image-link');
    const topTextInput = document.getElementById('top-text'); 
    const bottomTextInput = document.getElementById('bottom-text');
    
    // Template selection logic
    const templates = document.querySelectorAll('.template-thumb');
    templates.forEach(template => {
        template.addEventListener('click', () => {
            imageLinkInput.value = template.dataset.url;
            imageLinkInput.focus();
            
            // Visual feedback
            templates.forEach(t => t.style.borderColor = 'transparent');
            template.style.borderColor = 'aqua';
        });
    });

    // Ensure the output section exists
    let memeOutput = document.getElementById('meme-output');
    
    // Load saved memes on start
    loadSavedMemes();

    memeForm.addEventListener('submit', function(event) {
        event.preventDefault(); 
        
        const imageUrl = imageLinkInput.value.trim();
        const topText = topTextInput.value.trim();
        const bottomText = bottomTextInput.value.trim();
        
        if (!imageUrl) {
            alert('Please enter an image link.');
            return;
        }
        
        // Create and append the new meme (saved once image loads)
        const memeId = createMemeId();
        const newMeme = createLayeredMeme(imageUrl, topText, bottomText, {
            id: memeId,
            shouldSave: true
        });
        memeOutput.appendChild(newMeme);
        
        // Clear the form for the next meme
        memeForm.reset();
        templates.forEach(t => t.style.borderColor = 'transparent');
        
        // Scroll to the new meme smoothly
        setTimeout(() => {
            newMeme.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    });

    function getSavedMemes() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function setSavedMemes(memes) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(memes));
    }

    function createMemeId() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
        }
        return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    }

    function saveMeme(url, top, bottom, id = createMemeId()) {
        const savedMemes = getSavedMemes();
        savedMemes.push({ id, url, top, bottom });
        setSavedMemes(savedMemes);
    }

    function loadSavedMemes() {
        const savedMemes = getSavedMemes();
        savedMemes.forEach(meme => {
            const newMeme = createLayeredMeme(meme.url, meme.top, meme.bottom, {
                id: meme.id,
                shouldSave: false
            });
            memeOutput.appendChild(newMeme);
        });
    }

    function removeMemeFromStorage(url, top, bottom, id) {
        const savedMemes = getSavedMemes().filter(meme => {
            if (id && meme.id) {
                return meme.id !== id;
            }
            return !(meme.url === url && meme.top === top && meme.bottom === bottom);
        });
        setSavedMemes(savedMemes);
    }

    function wrapTextLines(ctx, text, maxWidth) {
        const trimmed = text.trim();
        if (!trimmed) return [];
        const words = trimmed.split(/\s+/);
        const lines = [];
        let currentLine = '';

        words.forEach(word => {
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            if (ctx.measureText(testLine).width > maxWidth && currentLine) {
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        });

        if (currentLine) {
            lines.push(currentLine);
        }
        return lines;
    }

    function drawWrappedText(ctx, text, x, startY, maxWidth, lineHeight, alignBottom = false) {
        const lines = wrapTextLines(ctx, text.toUpperCase(), maxWidth);
        if (!lines.length) return;

        ctx.textBaseline = alignBottom ? 'bottom' : 'top';
        const ordered = alignBottom ? [...lines].reverse() : lines;

        ordered.forEach((line, index) => {
            const y = alignBottom
                ? startY - index * lineHeight
                : startY + index * lineHeight;
            ctx.fillText(line, x, y, maxWidth);
            ctx.strokeText(line, x, y, maxWidth);
        });
    }

    function downloadMeme(url, top, bottom) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        // CORS must be enabled for images to be drawn on canvas and downloaded
        img.crossOrigin = "anonymous"; 
        
        img.onload = function() {
            canvas.width = img.width;
            canvas.height = img.height;
            
            // Draw image
            ctx.drawImage(img, 0, 0);
            
            // Configure text style
            const fontSize = Math.floor(canvas.width / 10);
            ctx.font = `${fontSize}px Anton, Impact, sans-serif`;
            ctx.fillStyle = "white";
            ctx.strokeStyle = "black";
            ctx.lineWidth = fontSize / 15;
            ctx.textAlign = "center";
            const maxTextWidth = canvas.width * 0.9;
            const lineHeight = fontSize * 1.1;
            
            // Draw top text
            if (top) {
                drawWrappedText(ctx, top, canvas.width / 2, 20, maxTextWidth, lineHeight, false);
            }
            
            // Draw bottom text
            if (bottom) {
                drawWrappedText(ctx, bottom, canvas.width / 2, canvas.height - 20, maxTextWidth, lineHeight, true);
            }
            
            // Trigger download
            const link = document.createElement('a');
            link.download = 'my-meme.png';
            link.href = canvas.toDataURL('image/png');
            link.click();
        };
        
        img.onerror = function() {
            alert("Sorry! This image cannot be downloaded due to security restrictions (CORS). Try a different image URL.");
        };
        
        img.src = url;
    }
    
    function createLayeredMeme(url, top, bottom, options = {}) {
        const { id = createMemeId(), shouldSave = false } = options;
        // Main container setup
        const container = document.createElement('div');
        container.classList.add('meme-container');
        container.dataset.memeId = id;
        container.title = 'Click to remove meme';
        
        // Add fade-in animation
        container.style.opacity = '0';
        container.style.transform = 'scale(0.9)';
        
        const img = document.createElement('img');
        img.alt = 'Generated meme';
        
        // Error handling for broken image links
        img.onerror = function() {
            if (!shouldSave) {
                removeMemeFromStorage(url, top, bottom, id);
            }
            alert("Failed to load image. Please check the URL.");
            container.remove();
        };
        
        // Fade in when image loads
        img.onload = function() {
            if (shouldSave) {
                saveMeme(url, top, bottom, id);
            }
            setTimeout(() => {
                container.style.transition = 'all 0.3s ease';
                container.style.opacity = '1';
                container.style.transform = 'scale(1)';
            }, 50);
        };

        img.src = url;
      
        const topDiv = document.createElement('div');
        topDiv.classList.add('meme-text', 'top-text'); 
        topDiv.textContent = top;
        
        const bottomDiv = document.createElement('div');
        bottomDiv.classList.add('meme-text', 'bottom-text'); 
        bottomDiv.textContent = bottom;
        
        // Add elements to container
        container.appendChild(img);
        if (top) container.appendChild(topDiv);
        if (bottom) container.appendChild(bottomDiv);
        
        // Add download button
        const downloadBtn = document.createElement('button');
        downloadBtn.type = 'button';
        downloadBtn.classList.add('download-btn');
        downloadBtn.textContent = 'Save 💾';
        downloadBtn.title = 'Download this meme';
        downloadBtn.setAttribute('aria-label', 'Download this meme');
        container.appendChild(downloadBtn);

        downloadBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Don't delete the meme!
            downloadMeme(url, top, bottom);
        });

        // Remove meme on click with animation
        container.addEventListener('click', function() {
            container.style.transform = 'scale(0.8)';
            container.style.opacity = '0';
            
            // Remove from storage
            removeMemeFromStorage(url, top, bottom, id);
            
            setTimeout(() => {
                container.remove();
            }, 300);
        });
        
        return container;
    }
});
