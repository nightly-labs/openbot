import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "Zatrzymaj wszystkich agentów",
  "menu.checkForUpdates": "Sprawdź aktualizacje…",
  "menu.preferences": "Ustawienia…",
  "menu.actualSize": "Rzeczywisty rozmiar",
  "menu.zoomIn": "Powiększ",
  "menu.zoomOut": "Pomniejsz",
  "menu.closeDeveloperTools": "Zamknij narzędzia dla programistów",
  "menu.copyLink": "Kopiuj link",
  "menu.copyImage": "Kopiuj obraz",
  "menu.quit": "Zamknij OpenBot",
  "menu.quitConfirmTitle": "Zamknąć OpenBot?",
  "menu.quitConfirmBody": "Agenci i rutyny zatrzymają się, dopóki nie otworzysz OpenBot ponownie.",
  "menu.quitConfirm": "Zamknij",
  "menu.quitHint": "Przytrzymaj ⌘Q lub naciśnij dwa razy, aby zamknąć",
  "menu.closeWorkingTitle": {
    one: "{count} agent nadal pracuje",
    few: "{count} agenci nadal pracują",
    many: "{count} agentów nadal pracuje",
    other: "{count} agenta nadal pracuje",
  },
  "menu.closeWorkingBody":
    "Jeśli zamkniesz OpenBot, agenci się zatrzymają. Zostaw go uruchomionego, aby skończyli. Aby znowu pokazać okno, otwórz OpenBot.",
  "menu.closeKeepRunning": "Nie zamykaj",
  "menu.closeChoiceTitle": "Czy OpenBot ma działać po zamknięciu okna?",
  "menu.closeChoiceBody":
    "Wtedy agenci, rutyny i dostęp zdalny działają dalej, a ikona OpenBot w zasobniku systemowym otwiera okno ponownie. Jeśli zakończysz, zatrzymają się do ponownego otwarcia OpenBot. Możesz to później zmienić w Ustawienia > Działanie aplikacji.",
  "menu.trayOpen": "Otwórz OpenBot",
  "menu.trayQuit": "Zamknij OpenBot",
  "menu.trayTooltip": "OpenBot",
  "menu.hideDynamicIsland": "Ukryj Dynamic Island",
  "menu.undo": "Cofnij",
  "menu.redo": "Przywróć",
  "menu.cut": "Wytnij",
  "menu.copy": "Kopiuj",
  "menu.paste": "Wklej",
  "menu.pasteAndMatchStyle": "Wklej i dopasuj styl",
  "menu.delete": "Usuń",
  "menu.selectAll": "Zaznacz wszystko",
} as const satisfies PartialTranslation<typeof source>;
