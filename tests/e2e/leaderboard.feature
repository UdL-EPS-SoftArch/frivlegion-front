Feature: Game leaderboard (Top 10) with player highlight
  In order to know how I rank against other players
  As a player
  I want to see the Top 10 scores of a game with my own position highlighted

  Scenario: View the game leaderboard on the game page
    Given I open the game page for "snake"
    Then I should see the game leaderboard section

  Scenario: Submitting a score refreshes the leaderboard and highlights the logged-in player
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When I open the game page for "snake"
    And the minigame emits a score of 950 for "snake"
    Then I should see a leaderboard entry for "player" with score "950" highlighted
