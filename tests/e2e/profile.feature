Feature: Player profile with recent games and personal bests
  In order to follow my progress and jump back into a game
  As a registered player
  I want to see my recently played games and best scores on my profile

  Scenario: The profile shows account details and activity sections
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When I open my profile page
    Then I should see the user page for "player"
    And I should see the profile section "Recently played"
    And I should see the profile section "My best scores"

  Scenario: A new score appears in recently played and best scores
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When I open the game page for "snake"
    And the minigame emits a score of 950 for "snake"
    Then I should see the score saved confirmation
    When I open my profile page
    Then I should see "Snake" in my recently played games
    And I should see "Snake" in my best scores

  Scenario: Mismatched new passwords are rejected
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When I open my profile page
    And I change my password to "newpassword1" confirmed as "newpassword2"
    Then I should see the profile error "Passwords do not match"

  Scenario: A player can delete their own account
    Given I register a new throwaway player
    Then I should be logged in
    When I open my profile page
    And I delete my account
    Then I should be logged out
