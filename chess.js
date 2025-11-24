// Chess Neo+ engine
// Legal moves, check & basic checkmate detection, medium AI, animations, PVP + PVA.
(function(){
  const WHITE = 'w';
  const BLACK = 'b';

  let board = [];
  let turn = WHITE;
  let selected = null;
  let legalMoves = [];
  let moveHistory = [];
  let soundOn = true;
  let mode = 'pva';        // 'pva' or 'pvp'
  let humanColor = WHITE;  // 'w' or 'b' (only for pva)
  let gameOver = false;

  let boardEl, statusTextEl, statusBannerEl, moveListEl;
  let btnNew, btnUndo, btnReset;
  let lastMove = null;

  // Exposed for Angular
  window.__chessSetSoundOn = function(v){ soundOn = v; };
  window.chessSetMode = function(m){ mode = (m==='pvp'?'pvp':'pva'); };
  window.chessSetHumanColor = function(c){ humanColor = (c==='b'?BLACK:WHITE); };
  window.chessNewGame = function(){ newGame(); };

  function init(){
    boardEl = document.getElementById('board');
    statusTextEl = document.getElementById('status-text');
    statusBannerEl = document.getElementById('status-banner');
    moveListEl = document.getElementById('move-list');
    btnNew = document.getElementById('btn-new');
    btnUndo = document.getElementById('btn-undo');
    btnReset = document.getElementById('btn-reset');

    buildBoardUI();
    newGame();

    btnNew.addEventListener('click', () => newGame());
    btnReset.addEventListener('click', () => newGame());
    btnUndo.addEventListener('click', undoMove);
  }

  function buildBoardUI(){
    boardEl.innerHTML = '';
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        const sq = document.createElement('div');
        sq.className = 'square ' + (((r+c)%2===0)?'light':'dark');
        if(r===7 || c===0){
          let label='';
          if(r===7) label = String.fromCharCode(97+c);
          if(c===0) label = (8-r).toString();
          sq.classList.add('coord');
          sq.dataset.label = label;
        }
        sq.dataset.row = r.toString();
        sq.dataset.col = c.toString();
        sq.addEventListener('click', onSquareClick);
        boardEl.appendChild(sq);
      }
    }
  }

  function newGame(){
    board = [
      ['r','n','b','q','k','b','n','r'],
      ['p','p','p','p','p','p','p','p'],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      ['P','P','P','P','P','P','P','P'],
      ['R','N','B','Q','K','B','N','R']
    ];
    turn = WHITE;
    selected = null;
    legalMoves = [];
    moveHistory = [];
    lastMove = null;
    gameOver = false;
    updateStatus('New game. White to move.');
    updateBanner('');
    render();
    renderHistory();

    // if vs AI and human chose black, let AI (white) move first
    if(mode==='pva' && humanColor===BLACK){
      scheduleAiMove();
    }
  }

  function undoMove(){
    if(moveHistory.length === 0 || gameOver) return;
    const last = moveHistory.pop();
    board = last.prevBoard;
    turn = last.prevTurn;
    selected = null;
    legalMoves = [];
    lastMove = null;
    gameOver = false;
    updateStatus('Move undone.');
    updateBanner('');
    render();
    renderHistory();
  }

  function onSquareClick(e){
    if(gameOver) return;
    if(mode==='pva' && turn !== humanColor) return; // AI's turn

    const sq = e.currentTarget;
    const r = parseInt(sq.dataset.row,10);
    const c = parseInt(sq.dataset.col,10);
    const piece = board[r][c];

    if(selected){
      const mv = legalMoves.find(m => m.to.r===r && m.to.c===c);
      if(mv){
        makeMove(mv);
        return;
      }
      if(piece && pieceColor(piece) === turn){
        selectSquare(r,c);
        return;
      }
      clearSelection();
      return;
    }

    if(piece && pieceColor(piece) === turn){
      selectSquare(r,c);
    }
  }

  function selectSquare(r,c){
    selected = {r,c};
    legalMoves = generateLegalMovesForSquare(r,c);
    highlightSelection();
  }

  function clearSelection(){
    selected = null;
    legalMoves = [];
    highlightSelection();
  }

  function highlightSelection(){
    const squares = boardEl.children;
    for(let i=0;i<squares.length;i++){
      squares[i].classList.remove('selected','highlight-move','highlight-capture');
    }
    if(selected){
      const idx = selected.r*8+selected.c;
      squares[idx].classList.add('selected');
      legalMoves.forEach(m => {
        const j = m.to.r*8 + m.to.c;
        squares[j].classList.add(m.capture ? 'highlight-capture':'highlight-move');
      });
    }
  }

  function makeMove(mv){
    const prevBoard = board.map(row => row.slice());
    const prevTurn = turn;

    const piece = board[mv.from.r][mv.from.c];
    board[mv.from.r][mv.from.c] = null;
    let movedPiece = piece;
    if(mv.promotion){
      movedPiece = (pieceColor(piece)===WHITE ? 'Q':'q');
    }
    board[mv.to.r][mv.to.c] = movedPiece;

    lastMove = mv;

    moveHistory.push({prevBoard, prevTurn, move: mv, piece: piece});

    playBeep(0.05, 660);
    turn = (turn===WHITE ? BLACK : WHITE);
    selected = null;
    legalMoves = [];

    const inCheck = isKingInCheck(turn);
    const hasMoves = playerHasAnyMoves(turn);
    if(inCheck && !hasMoves){
      updateStatus((turn===WHITE?'White':'Black') + ' is checkmated.');
      updateBanner('Checkmate! ' + (turn===WHITE?'Black':'White') + ' wins.');
      playBeep(0.15, 440);
      gameOver = true;
    } else if(!inCheck && !hasMoves){
      updateStatus('Stalemate.');
      updateBanner('Stalemate.');
      gameOver = true;
    } else if(inCheck){
      updateStatus((turn===WHITE?'White':'Black') + ' is in check.');
      updateBanner('Check!');
      gameOver = false;
    } else {
      updateStatus((turn===WHITE?'White':'Black') + ' to move.');
      updateBanner('');
      gameOver = false;
    }

    render();
    renderHistory();

    // if vs AI and game not over, let AI move
    if(!gameOver && mode==='pva' && turn !== humanColor){
      scheduleAiMove();
    }
  }

  function render(){
    const squares = boardEl.children;
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        const idx = r*8+c;
        const el = squares[idx];
        el.innerHTML = '';
        el.classList.remove('in-check');
        const piece = board[r][c];
        if(piece){
          const span = document.createElement('span');
          let cls = 'piece';
          if(lastMove && lastMove.to.r===r && lastMove.to.c===c){
            cls += ' piece-anim';
          }
          span.className = cls;
          span.textContent = pieceToChar(piece);
          el.appendChild(span);
        }
      }
    }
    const kingPos = findKing(turn);
    if(kingPos && isKingInCheck(turn)){
      const idx = kingPos.r*8 + kingPos.c;
      squares[idx].classList.add('in-check');
    }
    highlightSelection();
    if(window.__chessUpdateTurn){
      window.__chessUpdateTurn(turn);
    }
  }

  function renderHistory(){
    moveListEl.innerHTML = '';
    moveHistory.forEach((entry,idx) => {
      const li = document.createElement('li');
      li.textContent = algebraicFromMove(entry);
      moveListEl.appendChild(li);
    });
  }

  function pieceColor(p){ return (p === p.toUpperCase()) ? WHITE : BLACK; }

  function pieceToChar(p){
    const map={
      'P':'♙','N':'♘','B':'♗','R':'♖','Q':'♕','K':'♔',
      'p':'♟','n':'♞','b':'♝','r':'♜','q':'♛','k':'♚'
    };
    return map[p] || '?';
  }

  function findKing(color){
    const target = (color===WHITE?'K':'k');
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        if(board[r][c] === target) return {r,c};
      }
    }
    return null;
  }

  function isInside(r,c){ return r>=0 && r<8 && c>=0 && c<8; }

  function generateLegalMovesForSquare(r,c){
    const piece = board[r][c];
    if(!piece) return [];
    if(pieceColor(piece)!==turn) return [];
    const pseudo = generatePseudoMoves(r,c,piece);
    return pseudo.filter(isMoveLegal);
  }

  function generateAllLegalMovesForTurn(){
    const moves = [];
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        const piece = board[r][c];
        if(!piece || pieceColor(piece)!==turn) continue;
        const ms = generateLegalMovesForSquare(r,c);
        moves.push(...ms);
      }
    }
    return moves;
  }

  function generatePseudoMoves(r,c,piece){
    const color = pieceColor(piece);
    const moves = [];
    const dir = (color===WHITE ? -1 : 1);
    const enemy = (color===WHITE ? BLACK : WHITE);

    const addMove=(toR,toC,capture=false,promotion=false)=>{
      moves.push({from:{r,c}, to:{r:toR,c:toC}, capture, promotion});
    };

    const p = piece.toUpperCase();
    if(p==='P'){
      const f1 = r + dir;
      if(isInside(f1,c) && board[f1][c]==null){
        addMove(f1,c,false,(color===WHITE?f1===0:f1===7));
        const startRank = (color===WHITE?6:1);
        const f2 = r + 2*dir;
        if(r===startRank && board[f2][c]==null){
          addMove(f2,c,false,false);
        }
      }
      [-1,1].forEach(dc=>{
        const nr = r+dir, nc = c+dc;
        if(isInside(nr,nc) && board[nr][nc]!=null && pieceColor(board[nr][nc])===enemy){
          addMove(nr,nc,true,(color===WHITE?nr===0:nr===7));
        }
      });
    } else if(p==='N'){
      [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(d=>{
        const nr=r+d[0], nc=c+d[1];
        if(!isInside(nr,nc)) return;
        if(board[nr][nc]==null) addMove(nr,nc,false,false);
        else if(pieceColor(board[nr][nc])===enemy) addMove(nr,nc,true,false);
      });
    } else if(p==='B' || p==='R' || p==='Q'){
      const dirs=[];
      if(p==='B' || p==='Q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
      if(p==='R' || p==='Q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
      dirs.forEach(d=>{
        let nr=r+d[0], nc=c+d[1];
        while(isInside(nr,nc)){
          if(board[nr][nc]==null) addMove(nr,nc,false,false);
          else{
            if(pieceColor(board[nr][nc])===enemy) addMove(nr,nc,true,false);
            break;
          }
          nr+=d[0]; nc+=d[1];
        }
      });
    } else if(p==='K'){
      [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]].forEach(d=>{
        const nr=r+d[0], nc=c+d[1];
        if(!isInside(nr,nc)) return;
        if(board[nr][nc]==null) addMove(nr,nc,false,false);
        else if(pieceColor(board[nr][nc])===enemy) addMove(nr,nc,true,false);
      });
    }
    return moves;
  }

  function isMoveLegal(mv){
    const fromPiece = board[mv.from.r][mv.from.c];
    const toPiece = board[mv.to.r][mv.to.c];
    board[mv.from.r][mv.from.c] = null;
    let placed = fromPiece;
    if(mv.promotion){
      placed = (pieceColor(fromPiece)===WHITE?'Q':'q');
    }
    board[mv.to.r][mv.to.c] = placed;
    const inCheck = isKingInCheck(pieceColor(fromPiece));
    board[mv.from.r][mv.from.c] = fromPiece;
    board[mv.to.r][mv.to.c] = toPiece;
    return !inCheck;
  }

  function isKingInCheck(color){
    const king = findKing(color);
    if(!king) return false;
    const enemy = (color===WHITE?BLACK:WHITE);
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        const piece = board[r][c];
        if(!piece || pieceColor(piece)!==enemy) continue;
        const pseudo = generatePseudoMoves(r,c,piece);
        for(let i=0;i<pseudo.length;i++){
          if(pseudo[i].to.r === king.r && pseudo[i].to.c === king.c){
            return true;
          }
        }
      }
    }
    return false;
  }

  function playerHasAnyMoves(color){
    const saveTurn = turn;
    turn = color;
    const moves = generateAllLegalMovesForTurn();
    turn = saveTurn;
    return moves.length > 0;
  }

  function squareName(r,c){ return String.fromCharCode(97+c) + (8-r); }

  function algebraicFromMove(entry){
    const mv = entry.move;
    const pieceChar = entry.piece.toUpperCase();
    const from = squareName(mv.from.r,mv.from.c);
    const to = squareName(mv.to.r,mv.to.c);
    let prefix = '';
    if(pieceChar!=='P') prefix = pieceChar;
    let captureMark = mv.capture?'x':'';
    let promo = mv.promotion ? '=Q':'';
    return prefix + from + captureMark + to + promo;
  }

  function updateStatus(text){ if(statusTextEl) statusTextEl.textContent = text; }
  function updateBanner(text){ if(statusBannerEl) statusBannerEl.textContent = text; }

  // Medium AI: evaluate all legal moves, choose best by material score
  function scheduleAiMove(){
    setTimeout(()=>{
      if(gameOver || mode!=='pva' || turn === humanColor) return;
      const mv = computeBestAiMove();
      if(mv){
        makeMove(mv);
      }
    }, 450);
  }

  function computeBestAiMove(){
    const legal = generateAllLegalMovesForTurn();
    if(legal.length===0) return null;
    const aiColor = turn;
    let bestScore = -Infinity;
    let bestMoves = [];
    for(const mv of legal){
      const fromPiece = board[mv.from.r][mv.from.c];
      const toPiece = board[mv.to.r][mv.to.c];
      board[mv.from.r][mv.from.c] = null;
      let placed = fromPiece;
      if(mv.promotion){
        placed = (pieceColor(fromPiece)===WHITE?'Q':'q');
      }
      board[mv.to.r][mv.to.c] = placed;

      const score = evaluateBoard(aiColor);

      board[mv.from.r][mv.from.c] = fromPiece;
      board[mv.to.r][mv.to.c] = toPiece;
      if(score > bestScore){
        bestScore = score;
        bestMoves = [mv];
      } else if(score === bestScore){
        bestMoves.push(mv);
      }
    }
    if(bestMoves.length===0) return null;
    const idx = Math.floor(Math.random()*bestMoves.length);
    return bestMoves[idx];
  }

  function evaluateBoard(perspective){
    const values = {P:100,N:320,B:330,R:500,Q:900,K:20000};
    let total = 0;
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        const p = board[r][c];
        if(!p) continue;
        const val = values[p.toUpperCase()] || 0;
        total += (p===p.toUpperCase()?val:-val);
      }
    }
    return (perspective===WHITE? total : -total);
  }

  // sound
  let audioCtx = null;
  function playBeep(duration, freq){
    if(!soundOn) return;
    try{
      if(!audioCtx){
        const AC = window.AudioContext || window.webkitAudioContext;
        if(!AC) return;
        audioCtx = new AC();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq || 440;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    }catch(e){}
  }

  window.__chessUpdateTurn = function(){ /* Angular will override */ };

  window.addEventListener('DOMContentLoaded', init);
})();