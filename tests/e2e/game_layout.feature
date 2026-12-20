Feature: Minigame layout
  In order to actually play
  As a visitor
  I want the game to be shown at its full size, and to fill the screen in fullscreen

  Scenario Outline: The game is shown at its full height on the game page
    When I open the game page for "<game>"
    Then the game iframe should be at least 600 pixels tall

    Examples:
      | game         |
      | snake        |
      | memory-match |
      | tic-tac-toe  |

  Scenario: In fullscreen the game fills the screen
    When I open the game page for "snake"
    And I switch the game to fullscreen
    Then the game iframe should fill the screen height
