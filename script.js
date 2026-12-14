// ============================================================
// CS302: DFA-Based Lexical Analyzer for HEX, RGB & RGBA Codes
// Authors: Angelo G. Fua & Sheraica Mae P. Nobela (BSCS 3C)
// ============================================================

const isHexDigit = (ch) => /^[0-9a-fA-F]$/.test(ch)
const isDigit = (ch) => /^[0-9]$/.test(ch)
const isSpace = (ch) => ch === ' ' || ch === '\t' || ch === '\n'

/**
 * Runs the DFA scanner and records:
 * 1. State transition steps (trace)
 * 2. Formal DFA acceptance/rejection proof
 * 3. Specific rule & boundary evidence
 */
function scanColorCode(rawInput) {
  const input = rawInput.trim()
  const evidence = []
  const trace = []

  if (input.length === 0) {
    evidence.push({
      ok: false,
      text: 'Input is empty; no token characters were supplied.',
    })
    return {
      valid: false,
      token: 'TOKEN_ERROR',
      state: 'q_dead',
      formalSpec: 'Q = {q0, ..., q_accept, q_dead} | Start: q0',
      proof:
        'Scanner halted at q0 before reading any valid start symbol (# or r).',
      reason: 'Empty input. Expected #, rgb(, or rgba(.',
      trace,
      evidence,
    }
  }

  let state = 'q0'
  let i = 0

  // ----------------------------------------------------------
  // BRANCH 1: HEX DFA
  // ----------------------------------------------------------
  if (input[0] === '#') {
    state = 'q1'
    trace.push({ ch: '#', nextState: 'q1', ok: true })
    evidence.push({
      ok: true,
      text: "Prefix rule met: starts with '#' (q0 → q1).",
    })

    let hexCount = 0

    for (i = 1; i < input.length; i++) {
      const ch = input[i]

      if (!isHexDigit(ch)) {
        trace.push({ ch, nextState: 'q_dead', ok: false })
        evidence.push({
          ok: false,
          text: `Character '${ch}' at index ${i} is outside Σ_hex [0–9, a–f, A–F]; moved to dead state.`,
        })
        return {
          valid: false,
          token: 'TOKEN_ERROR',
          state: 'q_dead',
          formalSpec:
            'HEX DFA | Accepting (F): q4 (3-dig), q7 (6-dig), q9 (8-dig)',
          proof: `Rejected because character '${ch}' violated the hex alphabet and transitioned into the dead state (q_dead).`,
          reason: `Invalid hex character '${ch}' at position ${i + 1}.`,
          trace,
          evidence,
        }
      }

      hexCount++
      if (hexCount <= 8) {
        state = `q${hexCount + 1}`
        trace.push({ ch, nextState: state, ok: true })
      } else {
        trace.push({ ch, nextState: 'q_dead', ok: false })
        evidence.push({
          ok: false,
          text: `Exceeded 8 hex digits at character '${ch}'; moved to dead state.`,
        })
        return {
          valid: false,
          token: 'TOKEN_ERROR',
          state: 'q_dead',
          formalSpec:
            'HEX DFA | Accepting (F): q4 (3-dig), q7 (6-dig), q9 (8-dig)',
          proof: `Rejected because HEX length exceeded 8 digits, entering the dead state (q_dead).`,
          reason: 'HEX code exceeds maximum length of 8 digits.',
          trace,
          evidence,
        }
      }
    }

    evidence.push({
      ok: true,
      text: `Alphabet check passed: all ${hexCount} digit(s) belong to [0–9, a–f, A–F].`,
    })

    if (hexCount === 3 || hexCount === 6 || hexCount === 8) {
      evidence.push({
        ok: true,
        text: `Length check passed: ${hexCount} digits is one of the valid lengths (3, 6, or 8), ending in accepting state ${state}.`,
      })
      return {
        valid: true,
        token: 'TOKEN_HEX',
        state: state,
        color: input,
        formalSpec:
          'HEX DFA | Accepting (F): q4 (3-dig), q7 (6-dig), q9 (8-dig)',
        proof: `Accepted because input ended in accepting state ${state} after ${hexCount} valid hex digits.`,
        reason: `Accepted ${hexCount}-digit HEX color code.`,
        trace,
        evidence,
      }
    } else {
      evidence.push({
        ok: false,
        text: `Length check failed: ${hexCount} digits is not 3, 6, or 8; state ${state} is non-accepting.`,
      })
      return {
        valid: false,
        token: 'TOKEN_ERROR',
        state: state,
        formalSpec:
          'HEX DFA | Accepting (F): q4 (3-dig), q7 (6-dig), q9 (8-dig)',
        proof: `Rejected because final state ${state} (${hexCount} hex digits) is not in the accepting set F = {q4, q7, q9}.`,
        reason: `Invalid HEX length (${hexCount} digits). Must be 3, 6, or 8.`,
        trace,
        evidence,
      }
    }
  }

  // ----------------------------------------------------------
  // BRANCH 2: RGB / RGBA DFA
  // ----------------------------------------------------------
  if (input[0] === 'r') {
    let prefix = ''
    while (i < input.length && input[i] !== '(') {
      prefix += input[i]
      trace.push({ ch: input[i], nextState: `q_fn_${prefix}`, ok: true })
      i++
    }

    if (input[i] !== '(' || (prefix !== 'rgb' && prefix !== 'rgba')) {
      trace.push({ ch: input[i] || 'EOF', nextState: 'q_dead', ok: false })
      evidence.push({
        ok: false,
        text: `Expected function header 'rgb(' or 'rgba(', encountered '${prefix}${input[i] || ''}'.`,
      })
      return {
        valid: false,
        token: 'TOKEN_ERROR',
        state: 'q_dead',
        formalSpec: "RGB/RGBA DFA | Accepting (F): q_accept after ')'",
        proof: `Rejected because input did not form a valid 'rgb(' or 'rgba(' prefix before entering q_dead.`,
        reason: "Invalid prefix. Must start with 'rgb(' or 'rgba('.",
        trace,
        evidence,
      }
    }

    const isRGBA = prefix === 'rgba'
    state = isRGBA ? 'q_rgba_open' : 'q_rgb_open'
    trace.push({ ch: '(', nextState: state, ok: true })
    i++
    evidence.push({ ok: true, text: `Function header '${prefix}(' matched.` })

    const channelNames = ['Red', 'Green', 'Blue']

    for (let channel = 1; channel <= 3; channel++) {
      while (i < input.length && isSpace(input[i])) {
        trace.push({ ch: '⎵', nextState: state, ok: true })
        i++
      }

      let numStr = ''
      while (i < input.length && isDigit(input[i])) {
        numStr += input[i]
        trace.push({ ch: input[i], nextState: `q_c${channel}_read`, ok: true })
        i++
      }

      if (numStr.length === 0) {
        evidence.push({
          ok: false,
          text: `Missing integer value for ${channelNames[channel - 1]} channel.`,
        })
        return {
          valid: false,
          token: 'TOKEN_ERROR',
          state: 'q_dead',
          formalSpec: isRGBA
            ? 'RGBA DFA | Channels: 0–255, Alpha: 0.0–1.0'
            : 'RGB DFA | Channels: 0–255',
          proof: `Rejected because ${channelNames[channel - 1]} channel lacked a numeric value.`,
          reason: `Missing numeric value for channel ${channel}.`,
          trace,
          evidence,
        }
      }

      const numVal = Number(numStr)
      if (numVal < 0 || numVal > 255) {
        evidence.push({
          ok: false,
          text: `Range check failed: ${channelNames[channel - 1]} value ${numVal} is outside [0, 255].`,
        })
        return {
          valid: false,
          token: 'TOKEN_ERROR',
          state: 'q_dead',
          formalSpec: isRGBA
            ? 'RGBA DFA | Channels: 0–255, Alpha: 0.0–1.0'
            : 'RGB DFA | Channels: 0–255',
          proof: `Rejected because ${channelNames[channel - 1]} = ${numVal} violated the 0–255 bound and transitioned to q_dead.`,
          reason: `Value ${numVal} out of range (must be 0–255).`,
          trace,
          evidence,
        }
      }

      state = `q_chan_${channel}`
      evidence.push({
        ok: true,
        text: `Range check passed: ${channelNames[channel - 1]} = ${numVal} (0 ≤ ${numVal} ≤ 255).`,
      })

      while (i < input.length && isSpace(input[i])) {
        trace.push({ ch: '⎵', nextState: state, ok: true })
        i++
      }

      const needsComma = channel < 3 || isRGBA
      if (needsComma) {
        if (input[i] !== ',') {
          trace.push({ ch: input[i] || 'EOF', nextState: 'q_dead', ok: false })
          evidence.push({
            ok: false,
            text: `Delimiter check failed: expected ',' after ${channelNames[channel - 1]} channel.`,
          })
          return {
            valid: false,
            token: 'TOKEN_ERROR',
            state: 'q_dead',
            formalSpec: isRGBA
              ? 'RGBA DFA | Channels: 0–255, Alpha: 0.0–1.0'
              : 'RGB DFA | Channels: 0–255',
            proof: `Rejected because a comma separator was expected after ${channelNames[channel - 1]}.`,
            reason: `Expected ',' after channel ${channel}.`,
            trace,
            evidence,
          }
        }
        trace.push({ ch: ',', nextState: `q_comma_${channel}`, ok: true })
        i++
      }
    }

    if (isRGBA) {
      while (i < input.length && isSpace(input[i])) {
        trace.push({ ch: '⎵', nextState: 'q_comma_3', ok: true })
        i++
      }

      let alphaStr = ''
      let dotCount = 0

      while (i < input.length && (isDigit(input[i]) || input[i] === '.')) {
        if (input[i] === '.') dotCount++
        alphaStr += input[i]
        trace.push({ ch: input[i], nextState: 'q_alpha_read', ok: true })
        i++
      }

      const alphaVal = Number(alphaStr)
      if (
        alphaStr.length === 0 ||
        dotCount !== 1 ||
        alphaStr.startsWith('.') ||
        alphaStr.endsWith('.') ||
        Number.isNaN(alphaVal) ||
        alphaVal < 0.0 ||
        alphaVal > 1.0
      ) {
        evidence.push({
          ok: false,
          text: `Alpha check failed: '${alphaStr || 'missing'}' must be a decimal from 0.0 to 1.0.`,
        })
        return {
          valid: false,
          token: 'TOKEN_ERROR',
          state: 'q_dead',
          formalSpec: 'RGBA DFA | Channels: 0–255, Alpha: 0.0–1.0',
          proof: `Rejected because alpha '${alphaStr || 'missing'}' did not satisfy decimal range [0.0, 1.0].`,
          reason: `Invalid alpha '${alphaStr}'. Must be a decimal from 0.0 to 1.0.`,
          trace,
          evidence,
        }
      }

      state = 'q_alpha'
      evidence.push({
        ok: true,
        text: `Alpha check passed: ${alphaVal} is a valid decimal within [0.0, 1.0].`,
      })

      while (i < input.length && isSpace(input[i])) {
        trace.push({ ch: '⎵', nextState: state, ok: true })
        i++
      }
    }

    if (input[i] === ')' && i === input.length - 1) {
      trace.push({ ch: ')', nextState: 'q_accept', ok: true })
      evidence.push({
        ok: true,
        text: "Closing parenthesis ')' found at end of input (q_accept).",
      })
      return {
        valid: true,
        token: isRGBA ? 'TOKEN_RGBA' : 'TOKEN_RGB',
        state: 'q_accept',
        color: input,
        formalSpec: isRGBA
          ? 'RGBA DFA | Accepting (F): q_accept'
          : 'RGB DFA | Accepting (F): q_accept',
        proof: `Accepted because all parameters satisfied bounds and the DFA reached accepting state q_accept at ')'`,
        reason: `Accepted valid ${isRGBA ? 'RGBA' : 'RGB'} color code.`,
        trace,
        evidence,
      }
    }

    trace.push({ ch: input[i] || 'EOF', nextState: 'q_dead', ok: false })
    evidence.push({
      ok: false,
      text: "Closing check failed: missing ')' or extra trailing characters after ')'.",
    })
    return {
      valid: false,
      token: 'TOKEN_ERROR',
      state: 'q_dead',
      formalSpec: isRGBA
        ? 'RGBA DFA | Accepting (F): q_accept'
        : 'RGB DFA | Accepting (F): q_accept',
      proof: `Rejected because input did not terminate cleanly at ')' in accepting state q_accept.`,
      reason: "Expected closing ')' at the end of color expression.",
      trace,
      evidence,
    }
  }

  trace.push({ ch: input[0], nextState: 'q_dead', ok: false })
  evidence.push({
    ok: false,
    text: `Start transition failed: '${input[0]}' is not '#' or 'r' (rgb/rgba).`,
  })
  return {
    valid: false,
    token: 'TOKEN_ERROR',
    state: 'q_dead',
    formalSpec: 'Q = {q0, ..., q_accept, q_dead} | Start: q0',
    proof: `Rejected at start state q0 because '${input[0]}' is not a valid start symbol.`,
    reason: `Unexpected starting character '${input[0]}'.`,
    trace,
    evidence,
  }
}

// ============================================================
// UI & Quick View Modals Controller
// ============================================================
const colorInput = document.getElementById('colorInput')
const scanBtn = document.getElementById('scanBtn')
const statusOutput = document.getElementById('statusOutput')
const tokenOutput = document.getElementById('tokenOutput')
const stateOutput = document.getElementById('stateOutput')
const reasonOutput = document.getElementById('reasonOutput')
const colorSwatch = document.getElementById('colorSwatch')
const swatchLabel = document.getElementById('swatchLabel')
const studioCard = document.getElementById('studioCard')

// Color Preview Modal elements
const colorPreviewModal = document.getElementById('colorPreviewModal')
const closeColorModalBtn = document.getElementById('closeColorModalBtn')
const expandedSwatch = document.getElementById('expandedSwatch')
const colorModalTitle = document.getElementById('colorModalTitle')
const colorModalToken = document.getElementById('colorModalToken')
const colorModalCard = colorPreviewModal.querySelector('.color-modal-card')

// DFA Details Modal elements
const openModalBtn = document.getElementById('openModalBtn')
const closeModalBtn = document.getElementById('closeModalBtn')
const detailsModal = document.getElementById('detailsModal')
const modalVerdictBadge = document.getElementById('modalVerdictBadge')
const modalToken = document.getElementById('modalToken')
const dfaFormalSpec = document.getElementById('dfaFormalSpec')
const dfaProofSummary = document.getElementById('dfaProofSummary')
const dfaTraceStrip = document.getElementById('dfaTraceStrip')
const evidenceList = document.getElementById('evidenceList')

let latestResult = null

function populateModal(result) {
  if (!result) return

  modalVerdictBadge.textContent = result.valid
    ? '✔ VALID INPUT'
    : '✖ LEXICAL ERROR'
  modalVerdictBadge.style.color = result.valid ? 'var(--valid)' : 'var(--error)'
  modalToken.textContent = `${result.token} (${result.state})`
  dfaFormalSpec.textContent = result.formalSpec
  dfaProofSummary.textContent = result.proof

  // Render character-by-character DFA state trace
  dfaTraceStrip.innerHTML = ''
  if (!result.trace || result.trace.length === 0) {
    dfaTraceStrip.innerHTML = `<span class="trace-empty">No character transitions recorded.</span>`
  } else {
    result.trace.forEach((step) => {
      const pill = document.createElement('span')
      pill.className = `step-pill ${step.ok ? '' : 'err-step'}`
      pill.textContent = `'${step.ch}' → ${step.nextState}`
      dfaTraceStrip.appendChild(pill)
    })
  }

  // Render rule & boundary evidence
  evidenceList.innerHTML = ''
  result.evidence.forEach((ev) => {
    const li = document.createElement('li')
    li.className = `evidence-item ${ev.ok ? 'pass' : 'fail'}`
    li.innerHTML = `<span>${ev.ok ? '✔' : '✖'}</span><span>${ev.text}</span>`
    evidenceList.appendChild(li)
  })
}

function runScanner() {
  const result = scanColorCode(colorInput.value)
  latestResult = result

  tokenOutput.textContent = result.token
  stateOutput.textContent = result.state
  reasonOutput.textContent = result.reason

  if (result.valid) {
    statusOutput.textContent = 'VALID'
    statusOutput.style.color = 'var(--valid)'
    tokenOutput.className = 'token-pill valid'
    colorSwatch.style.setProperty('--preview-color', result.color)
    colorSwatch.disabled = false
    swatchLabel.textContent = 'PREVIEW'
    studioCard.style.borderColor = result.color
  } else {
    statusOutput.textContent = 'LEXICAL ERROR'
    statusOutput.style.color = 'var(--error)'
    tokenOutput.className = 'token-pill error'
    colorSwatch.style.setProperty('--preview-color', 'transparent')
    colorSwatch.disabled = true
    swatchLabel.textContent = 'INVALID'
    studioCard.style.borderColor = 'var(--error)'
  }

  if (!detailsModal.hidden) {
    populateModal(result)
  }
}

// Open Color Preview Quick View Modal
colorSwatch.addEventListener('click', () => {
  if (!latestResult || !latestResult.valid) return

  expandedSwatch.style.setProperty('--expanded-color', latestResult.color)
  colorModalTitle.textContent = latestResult.color
  colorModalToken.textContent = latestResult.token
  colorModalCard.style.borderColor = latestResult.color
  colorPreviewModal.hidden = false
})

closeColorModalBtn.addEventListener('click', () => {
  colorPreviewModal.hidden = true
})

colorPreviewModal.addEventListener('click', (e) => {
  if (e.target === colorPreviewModal) colorPreviewModal.hidden = true
})

// Open Validation Details Quick View Modal
openModalBtn.addEventListener('click', () => {
  if (!latestResult) runScanner()
  populateModal(latestResult)
  detailsModal.hidden = false
})

closeModalBtn.addEventListener('click', () => {
  detailsModal.hidden = true
})

// Close modal when clicking outside the modal card or pressing Escape
detailsModal.addEventListener('click', (e) => {
  if (e.target === detailsModal) detailsModal.hidden = true
})

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!colorPreviewModal.hidden) colorPreviewModal.hidden = true
    if (!detailsModal.hidden) detailsModal.hidden = true
  }
})

scanBtn.addEventListener('click', runScanner)
colorInput.addEventListener('input', runScanner)

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    colorInput.value = chip.dataset.val
    runScanner()
  })
})
