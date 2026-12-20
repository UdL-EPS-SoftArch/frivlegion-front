Feature: Admin-only navigation and pages
  In order to keep the administration area consistent
  As a player or an administrator
  I want admin-only links and pages to depend on my real role, also after reloading

  Scenario: An administrator keeps the Users link after reloading and can open the list
    Given I open the login page
    When I enter "admin" and "password"
    Then I should be logged in
    When I reload the page
    Then I should see the navigation link "Users"
    When I click the link "Users"
    Then I should see the users list with "player"

  Scenario: A player gets an "Admins only" page instead of an error
    Given I open the login page
    When I enter "player" and "password"
    Then I should be logged in
    When I reload the page
    Then I should not see the navigation link "Users"
    When I open the users page
    Then I should see the admins only message

  Scenario: A visitor who is not logged in is sent to the login page
    When I open the users page
    Then I should be on the login page

  Scenario: If the identity endpoint fails, the page keeps working without admin rights
    Given I open the login page
    When I enter "admin" and "password"
    Then I should be logged in
    When the identity endpoint fails
    And I reload the page
    Then I should see the catalog
    And I should not see the navigation link "Users"
