Feature: Play a real round of every minigame
  In order to know that each game is really wired to the platform
  As a QA engineer
  I want a round played in the game itself to store its score and progress, without the test touching the SDK

  Scenario Outline: A round played in <game> stores its score and progress
    Given I register a new throwaway player
    Then I should be logged in
    When I open the game page for "<game>"
    And I play a full round of "<game>"
    Then the API should have a score from "<game>" for me
    And the API should have saved progress from "<game>" for me

    Examples:
      | game         |
      | snake        |
      | memory-match |
      | tic-tac-toe  |
