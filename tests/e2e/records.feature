Feature: Create records from the user profile
  In order to keep some records private and share others
  As a registered user
  I want to define the visibility of the records I create

  Scenario: Create a private record
    Given I open the main page
    When I click the button "Login"
    And I enter "player" and "password"
    Then I should be logged in
    When I open my user page
    Then I should see the user page for "player"
    When I create a new record with name "Private E2E Record" and description "Visible only to me" and status "PRIVATE"
    Then I should see the record "Private E2E Record" with status "PRIVATE" in the list

  Scenario: Create a public record
    Given I open the main page
    When I click the button "Login"
    And I enter "player" and "password"
    Then I should be logged in
    When I open my user page
    Then I should see the user page for "player"
    When I create a new record with name "Public E2E Record" and description "Visible to everyone" and status "PUBLIC"
    Then I should see the record "Public E2E Record" with status "PUBLIC" in the list
    When I click on the record link "Public E2E Record"
    Then I should see the record detail page for "Public E2E Record" with status "PUBLIC"

  Scenario: A record without an explicit status is private by default
    Given I open the main page
    When I click the button "Login"
    And I enter "player" and "password"
    Then I should be logged in
    When I open my user page
    Then I should see the user page for "player"
    When I create a new record with name "Default E2E Record" and description "No status chosen"
    Then I should see the record "Default E2E Record" with status "PRIVATE" in the list

  Scenario: Owned records are paginated five at a time
    Given I open the main page
    When I click the button "Login"
    And I enter "player" and "password"
    Then I should be logged in
    When I open my user page
    Then I should see the user page for "player"
    When I create a new record with name "Page Fill 1" and description "Filling page one" and status "PRIVATE"
    And I create a new record with name "Page Fill 2" and description "Filling page one" and status "PRIVATE"
    And I create a new record with name "Page Fill 3" and description "Filling page one" and status "PRIVATE"
    And I create a new record with name "Page Fill 4" and description "Filling page one" and status "PRIVATE"
    And I create a new record with name "Page Fill 5" and description "Filling page one" and status "PRIVATE"
    And I create a new record with name "Page Fill 6" and description "Filling page two" and status "PRIVATE"
    Then I should see at most 5 owned records on the page
    And I should see the owned records page indicator "Page 1 of"
    When I click the button "Next"
    Then I should see the owned records page indicator "Page 2 of"
    And I should see at most 5 owned records on the page
    When I click the button "Previous"
    Then I should see the owned records page indicator "Page 1 of"

  Scenario: A player's page lists only the records they own
    Given I open the main page
    When I click the button "Login"
    And I enter "admin" and "password"
    Then I should be logged in
    When I open my user page
    Then I should see the user page for "admin"
    When I create a new record with name "Admin Public Record" and description "Owned by the admin" and status "PUBLIC"
    And I logout
    And I click the button "Login"
    And I enter "player" and "password"
    Then I should be logged in
    When I open my user page
    Then I should see the user page for "player"
    When I create a new record with name "Player Own Record" and description "Owned by the player" and status "PRIVATE"
    Then I should see the record "Player Own Record" with status "PRIVATE" in the list
    But I should not see the record "Admin Public Record" in my owned records
