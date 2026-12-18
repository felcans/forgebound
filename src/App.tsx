import { useState } from 'react'
import Forge from './forge'
import './App.css'

function App() {
  const [screen, setScreen] = useState<'title' | 'forge'>('title')

  return (
    <>
      {screen === 'title' && (
        <main className="title-screen">
          <div className="title-grain" aria-hidden="true" />
          <div className="title-topline">
            <span className="brand-mark"><span>F</span></span>
            <span className="eyebrow">A FORGEBOUND CHRONICLE</span>
            <span className="build-label">FIELD EDITION <i /></span>
          </div>
          <section className="title-content" aria-labelledby="game-title">
            <div className="sigil" aria-hidden="true">
              <span className="sigil-ring" />
              <span className="sigil-core">✦</span>
              <span className="sigil-line sigil-line-one" />
              <span className="sigil-line sigil-line-two" />
            </div>
            <p className="title-kicker">THE EMBERS REMEMBER</p>
            <h1 id="game-title">FORGE<span>BOUND</span></h1>
            <p className="title-subtitle">Shape the steel. Write your own legend.</p>
            <button className="enter-button" onClick={() => setScreen('forge')}>
              <span>Enter the forge</span>
              <span className="button-arrow" aria-hidden="true">↗</span>
            </button>
            <p className="title-note">YOUR WORKSHOP AWAITS</p>
          </section>
          <div className="title-footer">
            <span>ONE CRAFTSMAN · ONE COLLECTION</span>
            <span>V. 0.1.0</span>
          </div>
        </main>
      )}
      <div hidden={screen !== 'forge'}>
        <Forge onReturnToTitle={() => setScreen('title')} />
      </div>
    </>
  )
}

export default App
