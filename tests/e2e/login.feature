Feature: User login
  Scenario: Successful login
    Given I open the main page
    When I click the button "Login"
    And I enter "player" and "password"
    Then I should be logged in
    When I open my profile page
    Then I should see the user page for "player"
