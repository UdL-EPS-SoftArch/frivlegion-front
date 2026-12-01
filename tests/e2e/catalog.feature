Feature: Catalog grid with search and category filter
  In order to quickly find the game I want to play
  As a player
  I want to search games by title and filter them by category in the catalog grid

  Scenario: Search games by title in the catalog
    Given I open the main page
    When I search the catalog for "Snake"
    Then I should see the game "Snake" in the catalog grid
    And I should not see the game "Memory Match" in the catalog grid

  Scenario: Filter games by category in the catalog
    Given I open the main page
    When I filter the catalog by category "Puzzle"
    Then I should see the game "Memory Match" in the catalog grid
    And I should not see the game "Snake" in the catalog grid

  Scenario: Empty search results show a no games found state
    Given I open the main page
    When I search the catalog for "NonExistentArcadeGame999"
    Then I should see the empty catalog message "No games found"
