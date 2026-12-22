import type { LanguageProfile, HomeRewards, Run } from '../types.ts';
import { escape } from './dom.ts';

export function homeMarkup(profile: LanguageProfile, rewards: HomeRewards, guideUrl: string) {
  const hasGameChoice = profile.challenges.length > 1;
  const subject = profile.id === 'vi' ? profile.label : profile.romanization;
  const guideLabel = profile.id === 'vi' ? 'Vietnamese tone guide' : 'New to ' + subject + '?';
  return /* HTML */ ` <aside class="content-preview" role="status" hidden>
      <strong>${escape(profile.label)} is taking shape.</strong>
      <p>
        We’re gathering enough recordings to open the games. Explore the
        ${escape(profile.romanization)} guide while the collection grows.
      </p>
    </aside>
    <section class="home-welcome" aria-labelledby="welcome-heading">
      <h1 id="welcome-heading" tabindex="-1">Practice ${escape(subject)}</h1>
      <a class="home-guide-card" href="${escape(guideUrl)}" data-page="sounds">
        <span>
          <strong>${escape(guideLabel)}</strong>
          Open the guide
        </span>
        <span class="home-guide-arrow" aria-hidden="true">→</span>
      </a>
    </section>
    ${
      hasGameChoice
        ? /* HTML */ `<section class="mode-picker" aria-labelledby="mode-heading">
            <div class="mode-picker-heading">
              <h2 id="mode-heading">Choose a game</h2>
              <p><kbd>←</kbd> <kbd>→</kbd> choose · <kbd>Enter</kbd> start</p>
            </div>
            <div class="mode-cards">
              <button
                type="button"
                class="mode-card"
                data-mode-card
                data-destination="tone"
                aria-describedby="tone-mode-description"
              >
                <strong>Tone Tower</strong
                ><span id="tone-mode-description"
                  >Identify the correct tones to climb the tower.</span
                >
              </button>
              <button
                type="button"
                class="mode-card"
                data-mode-card
                data-destination="rail"
                aria-describedby="rail-mode-description"
              >
                <strong>Skyrail</strong
                ><span id="rail-mode-description"
                  >Type the correct ${profile.spellingName ?? profile.romanization} spelling before
                  the time runs out.</span
                >
              </button>
            </div>
          </section>`
        : ''
    }
    <section class="play-frame home-world" aria-label="Choose an adventure">
      <div class="home-map-layout">
        <div class="stage">
          <canvas
            class="map-canvas"
            width="480"
            height="400"
            aria-label="${hasGameChoice ? 'Tone Tower and Skyrail above the clouds' : 'Tone Tower above the clouds'}"
          ></canvas>
          <div class="home-reward-interactions" aria-label="Friends at home">
            ${(
              [
                ['tone', 'easy', 'Visit the tower butterflies'],
                ['tone', 'normal', 'Pet the rooftop cat'],
                ['tone', 'extreme', 'Wake the spire dragon'],
                ['tide', 'easy', 'Visit the station butterflies'],
                ['tide', 'normal', 'Pet the station cat'],
                ['tide', 'hard', 'Talk to the moon heron'],
                ['tide', 'extreme', 'Wake the golden dragon'],
              ] as const
            )
              .filter(
                ([world, difficulty]) =>
                  profile.challenges.includes(world) && rewards[world][difficulty],
              )
              .map(
                ([world, difficulty, label]) =>
                  `<button type="button" class="home-friend home-friend--${world}-${difficulty}" data-home-friend="${world}-${difficulty}" aria-label="${label}" title="${label}"></button>`,
              )
              .join('')}
          </div>
          <p id="home-reward-status" class="home-reward-status" role="status"></p>
        </div>
        <div class="dock">
          <div>
            <section id="saved-run" aria-labelledby="saved-run-title" hidden>
              <h2 id="saved-run-title">Unfinished run</h2>
              <p id="saved-run-details" class="small"></p>
              <div class="game-actions">
                <button id="resume-run" class="primary" type="button">Resume run</button>
                <button id="discard-run" class="quiet" type="button">Discard run</button>
              </div>
            </section>
            <p id="saved-run-status" class="small" role="status" hidden></p>
            <h2 id="destination-title"></h2>
            <div class="setup-tabs" role="group" aria-label="Game or practice">
              <button type="button" id="setup-game" aria-pressed="true">Play game</button>
              <button type="button" id="setup-practice" aria-pressed="false">Practice</button>
            </div>
            <div class="map-entry">
              <div id="setup-error" class="error" role="alert" tabindex="-1"></div>
              <button id="start-adventure" class="primary" type="button">
                <span id="start-adventure-label">Enter Tone Tower</span>
                <span aria-hidden="true">→</span>
              </button>
              <div id="setup-status" class="small" role="status"></div>
            </div>
            <div id="map-variants" class="title-variants"></div>
          </div>
        </div>
      </div>
    </section>`;
}

export function practiceResultsMarkup(run: Run, warning: string) {
  return /* HTML */ `<section class="results-view">
    <h1 tabindex="-1">Practice complete</h1>
    <div class="result-metrics">
      <div><strong>${run.cleared}</strong><span>Correct answers</span></div>
      <div><strong>${run.mistakes}</strong><span>Missed answers</span></div>
    </div>
    ${warning ? `<p class="small" role="status">${escape(warning)}</p>` : ''}
    <div class="results-actions">
      <button id="retry" class="primary" type="button">Practice again</button>
      ${run.missedPrompts.length ? '<button id="practise-mistakes" class="secondary" type="button">Practice your mistakes</button>' : ''}
      ${run.attempts ? '<button id="share-score" class="secondary" type="button" aria-live="polite">Share</button>' : ''}
      <button id="result-home" class="text-button" type="button">Back to Home</button>
    </div>
  </section>`;
}
