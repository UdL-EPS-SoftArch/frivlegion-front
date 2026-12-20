Feature: Launch a minigame from the catalog
  In order to start playing right away
  As a visitor
  I want to open a game from the catalog and see it running in the game player

  Scenario Outline: Play a game from the catalog grid
    Given I open the main page
    When I click "Play Now" on the catalog game "<game>"
    Then I should be on the game page for "<id>"
    And the game player should load the minigame "<heading>"

    Examples:
      | game         | id           | heading      |
      | Snake        | snake        | Neon Snake   |
      | Memory Match | memory-match | Memory Match |
      | Tic Tac Toe  | tic-tac-toe  | Tic-Tac-Toe  |
