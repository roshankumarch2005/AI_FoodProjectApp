import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search as SearchIcon } from "lucide-react";

const Search = () => {
  const [keyword, setKeyword] = useState("");
  const navigate = useNavigate();

  const searchHandler = (e) => {
    e.preventDefault();
    const trimmed = keyword.trim();
    if (trimmed) {
      navigate(`/eats/stores/search/${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/");
    }
  };

  return (
    <form className="oi-search-form" onSubmit={searchHandler}>
      <input
        type="search"
        id="search_field"
        className="oi-search-input"
        placeholder="Search restaurants by name..."
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        aria-label="Search restaurants"
      />
      <button type="submit" id="search_btn" className="oi-search-btn" aria-label="Search">
        <SearchIcon size={16} />
      </button>
    </form>
  );
};

export default Search;
