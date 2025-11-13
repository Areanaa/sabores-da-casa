// Interações da página Home: busca client-side, atalhos de teclado e confirmação de logout
(function(){
    const search = document.getElementById('search');
    const results = document.getElementById('results');
    const logoutLink = document.getElementById('logoutLink');

    function normalize(str){ return (str||'').toLowerCase(); }

    function filterCards(q){
        const qn = normalize(q).trim();
        const cards = results ? Array.from(results.querySelectorAll('.card')) : [];
        if(!qn){
            cards.forEach(c => c.style.display='');
            return;
        }
        cards.forEach(c => {
            const title = c.getAttribute('data-title') || '';
            const author = c.getAttribute('data-author') || '';
            const matches = title.includes(qn) || author.includes(qn);
            c.style.display = matches ? '' : 'none';
        });
    }

    if(search){
        search.addEventListener('input', e => filterCards(e.target.value));
    }

    // atalhos de teclado: C (cadastro), R (receitas), L (login/logout), P (postar), H (histórico)
    document.addEventListener('keydown', (e) => {
        if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; // não interferir na digitação
        const key = e.key.toLowerCase();
        if(key === 'c') window.location.href = '/cadastro';
        if(key === 'r') window.location.href = '/receitas';
        if(key === 'p') window.location.href = '/postar';
        if(key === 'h') window.location.href = '/historico';
        if(key === 'l') {
            // se houver link de logout, confirmar
            if(logoutLink){
                const ok = confirm('Deseja realmente sair?');
                if(ok) window.location.href = logoutLink.href;
            } else {
                window.location.href = '/login';
            }
        }
    });

    // proteção extra no clique de logout
    if(logoutLink){
        logoutLink.addEventListener('click', function(e){
            const ok = confirm('Deseja realmente sair?');
            if(!ok) e.preventDefault();
        });
    }
})();
