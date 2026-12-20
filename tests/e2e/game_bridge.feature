Feature: Minigame bridge through the real iframe
  In order to catch regressions in postMessage, HAL URIs or authentication
  As a QA engineer
  I want scores and saved progress to travel through the real game iframe to the API and back

  Scenario Outline: A score sent by the game is stored for the logged-in player
    Given I register a new throwaway player
    Then I should be logged in
    When I open the game page for "<game>"
    And the minigame "<game>" emits a unique score
    Then the API should store that score as my best on "<game>"

    Examples:
      | game         |
      | snake        |
      | memory-match |
      | tic-tac-toe  |

  Scenario Outline: Saved progress comes back to the game after a reload
    Given I register a new throwaway player
    Then I should be logged in
    When I record the messages the games receive
    And I open the game page for "<game>"
    And the minigame "<game>" has stopped saving on its own
    And the minigame "<game>" saves a unique state
    And I reload the page
    Then the minigame "<game>" should receive its saved state

    Examples:
      | game         |
      | snake        |
      | memory-match |
      | tic-tac-toe  |

  Scenario Outline: Bridge messages that do not come from the game iframe are ignored
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When I open the game page for "snake"
    And I watch the score requests
    And the bridge of "snake" is listening
    And <sender> posts a score of 987654 for "snake"
    Then the next score from "snake" reaches the API, but 987654 never does

    Examples:
      | sender                       |
      | a page from another origin   |
      | the game page itself         |
