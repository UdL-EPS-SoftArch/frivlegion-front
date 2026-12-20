Feature: Browse players as an administrator
  In order to manage the community
  As an administrator
  I want to open any player's page from the users list

  Scenario: Open a player's page from the users list
    Given I open the login page
    When I enter "admin" and "password"
    Then I should be logged in
    When I click the link "Users"
    And I click the link "player"
    Then I should be on a user page addressed by numeric id
    And I should see the user page for "player"

  Scenario Outline: An unknown or malformed user id shows a not-found state
    Given I open the login page
    When I enter "admin" and "password"
    Then I should be logged in
    When I open the user page "<id>"
    Then I should see the user not found message

    Examples:
      | id     |
      | 999999 |
      | player |
