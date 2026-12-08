Feature: Minigame bridge feedback
  In order to know whether my scores and progress are being kept
  As a player
  I want the game page to tell me when they cannot be saved

  Scenario: A visitor who is not logged in is told to log in to keep scores
    When I open the game page for "snake"
    And the minigame emits a score of 120 for "snake"
    Then I should see the game message "Log in to save your scores and progress."

  Scenario: A score the API rejects is reported to the player
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When the score API fails
    And I open the game page for "snake"
    And the minigame emits a score of 130 for "snake"
    Then I should see the game error "Could not save your score (130)"
