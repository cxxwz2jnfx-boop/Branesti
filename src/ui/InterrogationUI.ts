export type InterrogationChoiceId = 'badge' | 'bribe' | 'comply' | 'flee';

export interface InterrogationContext {
  officerName: string;
  hasPermitOrHighTrust: boolean;
  lei: number;
  bribeCost: number;
  strikes: number;
}

/**
 * Interactive Romanian Police Stop & Interrogation Modal (Phase 3.4):
 * Gives caught players 4 tactical choices instead of an abrupt automatic arrest.
 */
export class InterrogationUI {
  private root: HTMLDivElement;
  private onChooseCb: ((choice: InterrogationChoiceId) => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.style.zIndex = '58';
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(ctx: InterrogationContext, onChoose: (choice: InterrogationChoiceId) => void): void {
    this.onChooseCb = onChoose;
    const canBribe = ctx.lei >= ctx.bribeCost;
    this.root.innerHTML = `
      <div class="panel-card" style="width:min(580px,92vw);padding:22px 24px;border-left:4px solid #3b82f6;">
        <div style="font-family:var(--font-mono);font-size:11px;letter-spacing:0.12em;color:#60a5fa;margin-bottom:4px;">
          POLITIA ROMANA · OPRIRE IN CORDON · RETINERI: ${ctx.strikes}/3
        </div>
        <h2 style="margin:0 0 8px 0;font-size:20px;color:#f1f5f9;">${ctx.officerName} te-a oprit!</h2>
        <p style="margin:0 0 16px 0;font-size:13.5px;line-height:1.5;color:#cbd5e1;">
          "Stai pe loc! Esti in zona restrictionata sub cod de urmarire. Ce ai de declarat inainte sa te ducem la Postul de Politie?"
        </p>
        <div style="display:flex;flex-direction:column;gap:9px;">
          <button class="btn ${ctx.hasPermitOrHighTrust ? 'btn-primary' : ''}" data-int-choice="badge" ${ctx.hasPermitOrHighTrust ? '' : 'disabled style="opacity:0.45;"'}>
            [1] Prezinta Permisul Comisarului / Legitimatia de Presa ${ctx.hasPermitOrHighTrust ? '(Elibereaza imediat)' : '(Necesita Permis sau 30+ Incredere Politie)'}
          </button>
          <button class="btn" data-int-choice="bribe" ${canBribe ? '' : 'disabled style="opacity:0.45;"'}>
            [2] Ofera Mita (${ctx.bribeCost} Lei) ${canBribe ? `· Ai ${ctx.lei} Lei` : `· Insuficient (${ctx.lei}/${ctx.bribeCost} Lei)`}
          </button>
          <button class="btn" data-int-choice="comply">
            [3] Coopereaza (Retinere la Postul de Politie · +1 Retinere)
          </button>
          <button class="btn" data-int-choice="flee" style="border-color:#ef4444;color:#fca5a5;">
            [4] Impinge agentul si FUGI! (+Sprint Adrenalina · Alerta Maxima)
          </button>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-int-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = (btn as HTMLElement).dataset.intChoice as InterrogationChoiceId;
        this.close();
        this.onChooseCb?.(ch);
      });
    });

    this.root.classList.remove('hidden');
  }

  public close(): void {
    this.root.classList.add('hidden');
  }

  public dispose(): void {
    this.root.remove();
  }
}
